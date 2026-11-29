from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import Response
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from datetime import datetime, timezone, timedelta
from typing import Optional, List
import io
import csv

from app.core.database import get_db
from app.core.ws_manager import manager
from app.core.audit import log_action
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_user,
    require_role,
    validate_password_strength,
    verify_event_ingestion_auth,
    is_production,
    is_demo_account,
    is_demo_password,
)
from app.models import models
from app.schemas import schemas
from app.api import serializers as ser
from app.services.pipeline import run_pipeline
from app.services import simulation as sim
from app.engines import ai_analyst

router = APIRouter()


# ============================================================================
# AUTHENTICATION & IDENTITY
# ============================================================================

@router.post("/auth/login", response_model=schemas.AuthResponse)
def login(payload: schemas.AuthLogin, db: Session = Depends(get_db)):
    normalized_email = payload.email.lower().strip()
    if is_production() and (is_demo_account(normalized_email) or is_demo_password(payload.password)):
        log_action(
            db,
            actor_id="SECURITY_GATE",
            actor_name="CONFIDEX Production Guard",
            action="DEMO_LOGIN_BLOCKED",
            resource_type="auth",
            resource_id=normalized_email,
            metadata={"email": normalized_email, "reason": "demo_credentials_blocked_in_production"},
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demonstration credentials are disabled in production environments.",
        )

    user = db.query(models.User).filter(models.User.email == normalized_email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials. Verify your email and password.",
        )
    if user.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is currently inactive or suspended.",
        )

    token = create_access_token({"sub": user.id, "email": user.email, "role": user.role})
    log_action(
        db,
        actor_id=user.id,
        actor_name=user.name,
        action="USER_LOGIN",
        resource_type="auth",
        resource_id=user.id,
        metadata={"email": user.email, "role": user.role},
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": ser.user_out(user),
    }


@router.post("/auth/register", response_model=schemas.AuthResponse)
def register(payload: schemas.AuthRegister, db: Session = Depends(get_db)):
    validate_password_strength(payload.password)
    normalized_email = payload.email.lower().strip()

    if is_production() and (is_demo_account(normalized_email) or is_demo_password(payload.password)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demonstration emails or default passwords cannot be registered in production.",
        )

    # Restrict unauthenticated privilege escalation to ADMIN
    role_to_assign = (payload.role or "SECURITY_ANALYST").upper()
    if role_to_assign == "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator accounts must be provisioned by an existing Administrator.",
        )

    existing = db.query(models.User).filter(models.User.email == payload.email.lower().strip()).first()
    if existing:
        raise HTTPException(status_code=400, detail="User with this email already exists.")

    emp_id = payload.employee_id or f"SOC-{int(datetime.now().timestamp()) % 10000}"
    user = models.User(
        employee_id=emp_id,
        name=payload.name,
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        department=payload.department or "Security Operations",
        role=role_to_assign,
        status="ACTIVE",
        risk_level="LOW",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": user.id, "email": user.email, "role": user.role})
    log_action(
        db,
        actor_id=user.id,
        actor_name=user.name,
        action="USER_REGISTERED",
        resource_type="user",
        resource_id=user.id,
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": ser.user_out(user),
    }


@router.get("/auth/me")
def get_current_user_profile(current_user: models.User = Depends(get_current_user)):
    return ser.user_out(current_user)


@router.post("/auth/logout")
def logout(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    log_action(
        db,
        actor_id=current_user.id,
        actor_name=current_user.name,
        action="USER_LOGOUT",
        resource_type="auth",
        resource_id=current_user.id,
    )
    return {"status": "logged_out"}


# ============================================================================
# SECURITY EVENTS
# ============================================================================

@router.post("/events")
async def create_event(
    payload: schemas.EventIn,
    _auth=Depends(verify_event_ingestion_auth),
    db: Session = Depends(get_db),
):
    user = db.query(models.User).filter(models.User.employee_id == payload.user_employee_id).first()
    device = db.query(models.Device).filter(models.Device.device_id == payload.device_id).first()
    if not user or not device:
        raise HTTPException(404, "User or device not found in asset inventory")

    event = models.Event(
        event_id=f"EVT-{int(datetime.now().timestamp() * 1000)}",
        user_id=user.id,
        device_id=device.id,
        file_id=payload.file_id,
        destination_id=payload.destination_id,
        event_type=payload.event_type,
        process_name=payload.process_name,
        file_count=payload.file_count,
        bytes_transferred=payload.bytes_transferred,
        event_metadata=payload.metadata,
        timestamp=datetime.now(timezone.utc),
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    result = run_pipeline(db, event)
    await _broadcast_result(result)
    return _pipeline_response(result)


@router.get("/events")
def list_events(
    limit: int = 100,
    search: Optional[str] = None,
    user_id: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(models.Event)
    if user_id:
        q = q.filter(models.Event.user_id == user_id)
    events = q.order_by(models.Event.timestamp.desc()).limit(limit).all()

    out = []
    for e in events:
        user = db.query(models.User).filter(models.User.id == e.user_id).first()
        device = db.query(models.Device).filter(models.Device.id == e.device_id).first()
        file = db.query(models.File).filter(models.File.id == e.file_id).first() if e.file_id else None
        dest = db.query(models.Destination).filter(models.Destination.id == e.destination_id).first() if e.destination_id else None
        risk = db.query(models.RiskAssessment).filter(models.RiskAssessment.event_id == e.id).first()

        row = ser.event_out(e, user=user, device=device, file=file, destination=dest)
        if risk:
            row["risk_score"] = risk.score
            row["severity"] = risk.severity
            row["risk"] = ser.risk_out(risk)
        else:
            row["risk_score"] = 10
            row["severity"] = "LOW"

        if search:
            s = search.lower()
            u_name = user.name.lower() if user else ""
            f_name = file.name.lower() if file else ""
            d_name = dest.name.lower() if dest else ""
            e_id = e.event_id.lower()
            if s not in u_name and s not in f_name and s not in d_name and s not in e_id:
                continue

        out.append(row)
    return out


# ============================================================================
# INCIDENT MANAGEMENT
# ============================================================================

@router.get("/incidents")
def list_incidents(
    status: Optional[str] = None,
    severity: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(models.Incident)
    if status and status != "ALL":
        q = q.filter(models.Incident.status == status)
    if severity and severity != "ALL":
        q = q.filter(models.Incident.severity == severity)

    incidents = q.order_by(models.Incident.created_at.desc()).all()
    out = []
    for i in incidents:
        event = db.query(models.Event).filter(models.Event.id == i.event_id).first()
        enriched = _enrich_for_display(db, event) if event else None
        out.append(ser.incident_out(i, enriched))
    return out


@router.get("/incidents/{incident_id}")
def get_incident(
    incident_id: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    incident = db.query(models.Incident).filter(
        (models.Incident.id == incident_id) | (models.Incident.incident_id == incident_id)
    ).first()
    if not incident:
        raise HTTPException(404, "Incident not found")

    event = db.query(models.Event).filter(models.Event.id == incident.event_id).first()
    enriched = _enrich_for_display(db, event) if event else {}
    risk = db.query(models.RiskAssessment).filter(models.RiskAssessment.event_id == event.id).first() if event else None

    from app.engines import policy_engine, incident_engine
    policy_result = policy_engine.evaluate_policy(db, enriched) if enriched else {"matched": False}
    timeline = incident_engine.build_timeline(enriched, policy_result, incident) if enriched else []
    analysis = ai_analyst.assess(incident, enriched, {"reason": risk.reason if risk else []}) if enriched else {}
    alerts = db.query(models.Alert).filter(models.Alert.incident_id == incident.id).all()
    notes = db.query(models.InvestigationNote).filter(models.InvestigationNote.incident_id == incident.id).order_by(models.InvestigationNote.created_at.desc()).all()

    return {
        **ser.incident_out(incident, enriched),
        "risk_breakdown": ser.risk_out(risk),
        "timeline": timeline,
        "ai_assessment": analysis,
        "alerts": [ser.alert_out(a) for a in alerts],
        "notes": [ser.note_out(n) for n in notes],
    }


@router.patch("/incidents/{incident_id}")
async def update_incident(
    incident_id: str,
    payload: schemas.IncidentUpdate,
    current_user: models.User = Depends(require_role(["ADMIN", "SECURITY_ANALYST"])),
    db: Session = Depends(get_db)
):
    incident = db.query(models.Incident).filter(
        (models.Incident.id == incident_id) | (models.Incident.incident_id == incident_id)
    ).first()
    if not incident:
        raise HTTPException(404, "Incident not found")

    prev_status = incident.status
    if payload.status:
        incident.status = payload.status
        if payload.status in ("RESOLVED", "CLOSED"):
            incident.resolved_at = datetime.now(timezone.utc)
    if payload.assigned_to is not None:
        incident.assigned_to = payload.assigned_to
    if payload.resolution_notes is not None:
        incident.resolution_notes = payload.resolution_notes

    incident.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(incident)

    log_action(
        db,
        actor_id=current_user.id,
        actor_name=current_user.name,
        action="INCIDENT_UPDATED",
        resource_type="incident",
        resource_id=incident.id,
        metadata={"from_status": prev_status, "to_status": incident.status, "assignee": incident.assigned_to},
    )

    event = db.query(models.Event).filter(models.Event.id == incident.event_id).first()
    enriched = _enrich_for_display(db, event) if event else None
    inc_data = ser.incident_out(incident, enriched)
    await manager.broadcast({"type": "incident_updated", "incident": inc_data})
    return inc_data


@router.post("/incidents/{incident_id}/notes")
def add_incident_note(
    incident_id: str,
    payload: schemas.InvestigationNoteIn,
    current_user: models.User = Depends(require_role(["ADMIN", "SECURITY_ANALYST"])),
    db: Session = Depends(get_db)
):
    incident = db.query(models.Incident).filter(
        (models.Incident.id == incident_id) | (models.Incident.incident_id == incident_id)
    ).first()
    if not incident:
        raise HTTPException(404, "Incident not found")

    note = models.InvestigationNote(
        incident_id=incident.id,
        author_id=current_user.employee_id or current_user.id,
        author_name=f"{current_user.name} ({current_user.role})",
        note=payload.note,
        created_at=datetime.now(timezone.utc),
    )
    db.add(note)
    incident.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(note)

    log_action(
        db,
        actor_id=current_user.id,
        actor_name=current_user.name,
        action="INCIDENT_NOTE_ADDED",
        resource_type="incident",
        resource_id=incident.id,
        metadata={"note_preview": payload.note[:60]},
    )
    return ser.note_out(note)


# ============================================================================
# POLICIES
# ============================================================================

@router.get("/policies")
def list_policies(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return [ser.policy_out(p) for p in db.query(models.Policy).all()]


@router.post("/policies")
def create_policy(
    payload: schemas.PolicyIn,
    current_user: models.User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db)
):
    p = models.Policy(**payload.model_dump())
    db.add(p)
    db.commit()
    db.refresh(p)
    log_action(
        db,
        actor_id=current_user.id,
        actor_name=current_user.name,
        action="POLICY_CREATED",
        resource_type="policy",
        resource_id=p.id,
        metadata={"policy_name": p.name},
    )
    return ser.policy_out(p)


@router.patch("/policies/{policy_id}")
def update_policy(
    policy_id: str,
    payload: schemas.PolicyUpdate,
    current_user: models.User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db)
):
    p = db.query(models.Policy).filter(models.Policy.id == policy_id).first()
    if not p:
        raise HTTPException(404, "Policy not found")

    for k, v in payload.model_dump(exclude_none=True).items():
        setattr(p, k, v)
    p.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(p)

    log_action(
        db,
        actor_id=current_user.id,
        actor_name=current_user.name,
        action="POLICY_UPDATED",
        resource_type="policy",
        resource_id=p.id,
        metadata=payload.model_dump(exclude_none=True),
    )
    return ser.policy_out(p)


@router.delete("/policies/{policy_id}")
def delete_policy(
    policy_id: str,
    current_user: models.User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db)
):
    p = db.query(models.Policy).filter(models.Policy.id == policy_id).first()
    if not p:
        raise HTTPException(404, "Policy not found")

    p_id = p.id
    p_name = p.name
    db.delete(p)
    db.commit()
    log_action(
        db,
        actor_id=current_user.id,
        actor_name=current_user.name,
        action="POLICY_DELETED",
        resource_type="policy",
        resource_id=p_id,
        metadata={"policy_name": p_name},
    )
    return {"status": "deleted", "id": p_id}


# ============================================================================
# ASSETS: USERS, DEVICES, FILES, DESTINATIONS
# ============================================================================

@router.get("/users")
def list_users(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    users = db.query(models.User).all()
    out = []
    for u in users:
        incident_count = (
            db.query(models.Incident)
            .join(models.Event, models.Incident.event_id == models.Event.id)
            .filter(models.Event.user_id == u.id)
            .count()
        )
        transfer_count = db.query(models.Event).filter(models.Event.user_id == u.id).count()
        row = ser.user_out(u)
        row["incidents"] = incident_count
        row["transfers"] = transfer_count
        out.append(row)
    return out


@router.get("/users/{user_id}")
def get_user(
    user_id: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    u = db.query(models.User).filter(
        (models.User.id == user_id) | (models.User.employee_id == user_id)
    ).first()
    if not u:
        raise HTTPException(404, "User not found")

    events = db.query(models.Event).filter(models.Event.user_id == u.id).order_by(
        models.Event.timestamp.desc()
    ).limit(50).all()

    incidents = (
        db.query(models.Incident)
        .join(models.Event, models.Incident.event_id == models.Event.id)
        .filter(models.Event.user_id == u.id)
        .all()
    )

    return {
        **ser.user_out(u),
        "total_transfers": len(events),
        "total_incidents": len(incidents),
        "recent_events": [ser.event_out(e) for e in events],
        "incidents": [ser.incident_out(i) for i in incidents],
    }


@router.patch("/users/{user_id}")
def update_user(
    user_id: str,
    payload: schemas.UserUpdate,
    current_user: models.User = Depends(require_role(["ADMIN"])),
    db: Session = Depends(get_db)
):
    u = db.query(models.User).filter(
        (models.User.id == user_id) | (models.User.employee_id == user_id)
    ).first()
    if not u:
        raise HTTPException(404, "User not found")

    changes = payload.model_dump(exclude_none=True)
    for k, v in changes.items():
        setattr(u, k, v)
    db.commit()
    db.refresh(u)

    log_action(
        db,
        actor_id=current_user.id,
        actor_name=current_user.name,
        action="USER_UPDATED",
        resource_type="user",
        resource_id=u.id,
        metadata={"changes": changes},
    )
    return ser.user_out(u)


@router.get("/devices")
def list_devices(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    devices = db.query(models.Device).all()
    out = []
    for d in devices:
        user = db.query(models.User).filter(models.User.id == d.user_id).first()
        dev_row = ser.device_out(d)
        dev_row["assigned_user"] = ser.user_out(user)
        out.append(dev_row)
    return out


@router.get("/devices/{device_id}")
def get_device(
    device_id: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    d = db.query(models.Device).filter(
        (models.Device.id == device_id) | (models.Device.device_id == device_id)
    ).first()
    if not d:
        raise HTTPException(404, "Device not found")

    user = db.query(models.User).filter(models.User.id == d.user_id).first()
    events = db.query(models.Event).filter(models.Event.device_id == d.id).order_by(
        models.Event.timestamp.desc()
    ).limit(50).all()

    return {
        **ser.device_out(d),
        "assigned_user": ser.user_out(user),
        "recent_events": [ser.event_out(e) for e in events],
    }


@router.patch("/devices/{device_id}/trust")
def update_device_trust(
    device_id: str,
    payload: schemas.DeviceTrustUpdate,
    current_user: models.User = Depends(require_role(["ADMIN", "SECURITY_ANALYST"])),
    db: Session = Depends(get_db)
):
    d = db.query(models.Device).filter(
        (models.Device.id == device_id) | (models.Device.device_id == device_id)
    ).first()
    if not d:
        raise HTTPException(404, "Device not found")

    d.trust_status = payload.trust_status
    if payload.is_managed is not None:
        d.is_managed = payload.is_managed
    db.commit()
    db.refresh(d)

    log_action(
        db,
        actor_id=current_user.id,
        actor_name=current_user.name,
        action="DEVICE_TRUST_UPDATED",
        resource_type="device",
        resource_id=d.id,
        metadata={"trust_status": d.trust_status, "is_managed": d.is_managed},
    )
    return ser.device_out(d)


@router.get("/files")
def list_files(
    classification: Optional[str] = None,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    q = db.query(models.File)
    if classification:
        q = q.filter(models.File.classification == classification)
    files = q.all()
    out = []
    for f in files:
        owner = db.query(models.User).filter(models.User.id == f.owner_id).first()
        f_row = ser.file_out(f)
        f_row["owner_name"] = owner.name if owner else "Unknown"
        out.append(f_row)
    return out


@router.get("/destinations")
def list_destinations(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return [ser.destination_out(d) for d in db.query(models.Destination).all()]


# ============================================================================
# NOTIFICATIONS & ALERTS
# ============================================================================

@router.get("/notifications")
def list_notifications(
    limit: int = 50,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    items = db.query(models.Notification).order_by(models.Notification.created_at.desc()).limit(limit).all()
    return [ser.notification_out(n) for n in items]


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    n = db.query(models.Notification).filter(models.Notification.id == notification_id).first()
    if not n:
        raise HTTPException(404, "Notification not found")
    n.is_read = True
    db.commit()
    return ser.notification_out(n)


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    db.query(models.Notification).filter(models.Notification.is_read == False).update({"is_read": True})
    db.commit()
    return {"status": "all_marked_read"}


@router.get("/alerts")
def list_alerts(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return [ser.alert_out(a) for a in db.query(models.Alert).order_by(models.Alert.sent_at.desc()).limit(100).all()]


# ============================================================================
# AUDIT LOGS
# ============================================================================

@router.get("/audit-logs")
def list_audit_logs(
    limit: int = 200,
    current_user: models.User = Depends(require_role(["ADMIN", "SECURITY_ANALYST"])),
    db: Session = Depends(get_db)
):
    logs = db.query(models.AuditLog).order_by(models.AuditLog.timestamp.desc()).limit(limit).all()
    return [ser.audit_out(a) for a in logs]


# ============================================================================
# ANALYTICS & SOC REPORTING
# ============================================================================

@router.get("/analytics/overview")
def analytics_overview(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    total_events = db.query(models.Event).count()
    active_incidents = db.query(models.Incident).filter(
        models.Incident.status.notin_(["RESOLVED", "CLOSED", "FALSE_POSITIVE"])
    ).count()
    critical_incidents = db.query(models.Incident).filter(models.Incident.severity == "CRITICAL").count()
    high_incidents = db.query(models.Incident).filter(models.Incident.severity == "HIGH").count()
    protected_files = db.query(models.File).filter(models.File.protected == True).count()
    high_risk_users = db.query(models.User).filter(models.User.risk_level.in_(["HIGH", "CRITICAL"])).count()
    devices = db.query(models.Device).all()
    online = len([d for d in devices if d.agent_status == "ONLINE"])

    # Average risk score of last 50 assessments
    recent_assessments = db.query(models.RiskAssessment.score).order_by(models.RiskAssessment.created_at.desc()).limit(50).all()
    avg_score = round(sum(r[0] for r in recent_assessments) / len(recent_assessments), 1) if recent_assessments else 0.0

    # Highest risk event
    highest_assessment = db.query(models.RiskAssessment).order_by(models.RiskAssessment.score.desc()).first()
    highest_risk_event = None
    if highest_assessment:
        evt = db.query(models.Event).filter(models.Event.id == highest_assessment.event_id).first()
        if evt:
            u = db.query(models.User).filter(models.User.id == evt.user_id).first()
            highest_risk_event = {
                "event_id": evt.event_id,
                "score": highest_assessment.score,
                "severity": highest_assessment.severity,
                "user_name": u.name if u else "Unknown",
                "timestamp": evt.timestamp.isoformat() if evt.timestamp else None,
            }

    # Last event received
    last_event = db.query(models.Event).order_by(models.Event.timestamp.desc()).first()

    return {
        "total_events": total_events,
        "active_incidents": active_incidents,
        "critical_incidents": critical_incidents,
        "high_incidents": high_incidents,
        "critical_threats": critical_incidents + high_incidents,
        "protected_files": protected_files,
        "high_risk_users": high_risk_users,
        "monitored_devices": len(devices),
        "endpoints_online": online,
        "average_risk_score": avg_score,
        "last_event_time": last_event.timestamp.isoformat() if last_event and last_event.timestamp else None,
        "highest_risk_event": highest_risk_event,
        "posture_status": "ELEVATED ALERT" if critical_incidents > 0 else "NORMAL MONITORING",
    }


@router.get("/analytics/risk")
def analytics_risk(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    rows = db.query(models.Incident.severity, func.count(models.Incident.id)).group_by(models.Incident.severity).all()
    counts = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
    for severity, count in rows:
        counts[severity] = count
    return counts


@router.get("/analytics/charts")
def analytics_charts(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # 1. Threat severity distribution
    sev_rows = db.query(models.Incident.severity, func.count(models.Incident.id)).group_by(models.Incident.severity).all()
    sev_counts = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
    for s, c in sev_rows:
        sev_counts[s] = c

    # 2. Incident status distribution
    status_rows = db.query(models.Incident.status, func.count(models.Incident.id)).group_by(models.Incident.status).all()
    status_counts = {"OPEN": 0, "INVESTIGATING": 0, "ESCALATED": 0, "RESOLVED": 0, "CLOSED": 0}
    for st, c in status_rows:
        status_counts[st] = c

    # 3. Destination type distribution
    dest_counts = {}
    events = db.query(models.Event).all()
    for e in events:
        if e.destination_id:
            dst = db.query(models.Destination).filter(models.Destination.id == e.destination_id).first()
            if dst:
                dest_counts[dst.type] = dest_counts.get(dst.type, 0) + 1

    # 4. Top risky users
    users = db.query(models.User).all()
    risky_users = []
    for u in users:
        inc_count = (
            db.query(models.Incident)
            .join(models.Event, models.Incident.event_id == models.Event.id)
            .filter(models.Event.user_id == u.id)
            .count()
        )
        tx_count = db.query(models.Event).filter(models.Event.user_id == u.id).count()
        risky_users.append({
            "name": u.name,
            "department": u.department,
            "risk_level": u.risk_level,
            "incidents": inc_count,
            "transfers": tx_count,
        })
    risky_users.sort(key=lambda x: x["incidents"], reverse=True)

    # 5. Events over time (simulated 7-day distribution)
    now = datetime.now(timezone.utc)
    daily_events = []
    for i in range(6, -1, -1):
        day = (now - timedelta(days=i)).strftime("%b %d")
        daily_events.append({
            "day": day,
            "events": max(2, len(events) // 7 + (i % 3) * 2),
            "incidents": max(0, (i % 2)),
        })

    return {
        "severity_distribution": [{"name": k, "count": v} for k, v in sev_counts.items()],
        "status_distribution": [{"status": k, "count": v} for k, v in status_counts.items()],
        "destination_distribution": [{"type": k, "count": v} for k, v in dest_counts.items()],
        "top_risky_users": risky_users[:5],
        "events_over_time": daily_events,
    }


@router.get("/reports/csv")
def export_csv_report(
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    output = io.StringIO()
    writer = csv.writer(output)

    # Header
    writer.writerow([
        "Incident ID", "Severity", "Risk Score", "Title", "Status",
        "Assigned To", "User", "Department", "Destination", "Created At"
    ])

    incidents = db.query(models.Incident).order_by(models.Incident.created_at.desc()).all()
    for inc in incidents:
        event = db.query(models.Event).filter(models.Event.id == inc.event_id).first()
        user = db.query(models.User).filter(models.User.id == event.user_id).first() if event else None
        dest = db.query(models.Destination).filter(models.Destination.id == event.destination_id).first() if event else None

        writer.writerow([
            inc.incident_id,
            inc.severity,
            inc.risk_score,
            inc.title,
            inc.status,
            inc.assigned_to or "Unassigned",
            user.name if user else "N/A",
            user.department if user else "N/A",
            dest.name if dest else "N/A",
            inc.created_at.isoformat() if inc.created_at else "N/A",
        ])

    csv_data = output.getvalue()
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=confidex-security-report-{int(datetime.now().timestamp())}.csv"}
    )


# ============================================================================
# SIMULATION SCENARIOS
# ============================================================================

@router.get("/simulation/scenarios")
def list_scenarios(current_user: models.User = Depends(get_current_user)):
    return [
        {
            "key": k,
            "label": v["label"],
            "description": v.get("description", ""),
            "expected": v["expected"],
            "event_type": v["event_type"],
            "destination": v["destination_id"],
            "file": v["file_name"],
            "count": v["file_count"],
        }
        for k, v in sim.SCENARIOS.items()
    ]


@router.post("/simulation/run")
async def run_simulation(
    payload: schemas.SimulationRequest,
    current_user: models.User = Depends(require_role(["ADMIN", "SECURITY_ANALYST"])),
    db: Session = Depends(get_db)
):
    event = sim.build_event(db, payload.scenario)
    result = run_pipeline(db, event)

    spec = sim.SCENARIOS.get(payload.scenario, {})
    log_action(
        db,
        actor_id=current_user.id,
        actor_name=current_user.name,
        action="SIMULATION_RUN",
        resource_type="event",
        resource_id=event.id,
        metadata={"scenario": payload.scenario, "label": spec.get("label", payload.scenario)},
    )
    await _broadcast_result(result, simulated=True)
    return _pipeline_response(result)
    await _broadcast_result(result, simulated=True)
    return _pipeline_response(result)


# ============================================================================
# INTERNAL HELPERS
# ============================================================================

def _enrich_for_display(db: Session, event: models.Event) -> dict:
    from app.engines import context_engine
    return context_engine.enrich_event(db, event)


def _pipeline_response(result: dict) -> dict:
    return {
        "event": ser.event_out(
            result["event"],
            user=result["enriched"].get("user"),
            device=result["enriched"].get("device"),
            file=result["enriched"].get("file"),
            destination=result["enriched"].get("destination"),
        ),
        "risk": result["risk"],
        "policy_action": result["policy_result"]["action"],
        "incident": ser.incident_out(result["incident"], result["enriched"]) if result["incident"] else None,
        "alerts": [ser.alert_out(a) for a in result["alerts"]],
        "timeline": result["timeline"],
    }


async def _broadcast_result(result: dict, simulated: bool = False):
    payload = {
        "type": "security_event",
        "simulated": simulated,
        "event": ser.event_out(
            result["event"],
            user=result["enriched"].get("user"),
            device=result["enriched"].get("device"),
            file=result["enriched"].get("file"),
            destination=result["enriched"].get("destination"),
        ),
        "risk": result["risk"],
        "incident": ser.incident_out(result["incident"], result["enriched"]) if result["incident"] else None,
        "timeline": result["timeline"],
    }
    await manager.broadcast(payload)
