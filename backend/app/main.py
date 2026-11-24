"""
CONFIDEX API — see README.md for setup/run instructions.
"""
from datetime import datetime, timezone
from fastapi import FastAPI, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from sqlalchemy import func

from . import models, schemas
from .database import get_db, engine, Base
from .ws_manager import manager
from .engines import pipeline, scenarios
from .engines.risk_engine import severity_for

Base.metadata.create_all(bind=engine)

app = FastAPI(title="CONFIDEX API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # prototype only — restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------- helpers --
def _broadcast_result(result: dict):
    incident = result["incident"]
    payload = {
        "type": "INCIDENT_CREATED" if incident else "EVENT_LOGGED",
        "event": {
            "event_id": result["event"].event_id,
            "event_type": result["event"].event_type,
            "timestamp": result["event"].timestamp,
        },
        "risk": {
            "score": result["risk_result"].score,
            "severity": result["risk_result"].severity,
        },
        "policy_action": result["policy_decision"].action,
    }
    if incident:
        payload["incident"] = {
            "incident_id": incident.incident_id,
            "title": incident.title,
            "severity": incident.severity,
            "risk_score": incident.risk_score,
            "status": incident.status,
            "created_at": incident.created_at,
        }
    return payload


async def _dispatch_event(db: Session, event: models.Event):
    result = pipeline.run_pipeline(db, event)
    await manager.broadcast(_broadcast_result(result))
    return result


# ------------------------------------------------------------------ events --
@app.post("/api/events")
async def create_event(payload: schemas.EventIn, db: Session = Depends(get_db)):
    user = db.query(models.User).filter_by(employee_id=payload.user_employee_id).first()
    device = db.query(models.Device).filter_by(device_id=payload.device_id).first()
    if not user or not device:
        raise HTTPException(404, "Unknown user or device")

    file = db.query(models.FileAsset).filter_by(file_id=payload.file_id).first() if payload.file_id else None
    destination = (
        db.query(models.Destination).filter_by(destination_id=payload.destination_id).first()
        if payload.destination_id else None
    )

    event = models.Event(
        user_id=user.id, device_id=device.id,
        file_id=file.id if file else None,
        destination_id=destination.id if destination else None,
        event_type=payload.event_type, process_name=payload.process_name,
        file_count=payload.file_count, bytes_transferred=payload.bytes_transferred,
        event_metadata=payload.metadata,
        timestamp=datetime.now(timezone.utc),
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    result = await _dispatch_event(db, event)
    return {
        "event_id": event.event_id,
        "risk_score": result["risk_result"].score,
        "severity": result["risk_result"].severity,
        "policy_action": result["policy_decision"].action,
        "incident_id": result["incident"].incident_id if result["incident"] else None,
    }


@app.get("/api/events")
def list_events(limit: int = 50, db: Session = Depends(get_db)):
    events = db.query(models.Event).order_by(models.Event.timestamp.desc()).limit(limit).all()
    out = []
    for e in events:
        out.append({
            "event_id": e.event_id,
            "event_type": e.event_type,
            "timestamp": e.timestamp,
            "user": e.user.name if e.user else None,
            "device": e.device.device_id if e.device else None,
            "file": e.file.name if e.file else None,
            "destination": e.destination.name if e.destination else None,
            "file_count": e.file_count,
            "bytes_transferred": e.bytes_transferred,
        })
    return out


# --------------------------------------------------------------- incidents --
@app.get("/api/incidents")
def list_incidents(status: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.Incident)
    if status:
        q = q.filter(models.Incident.status == status)
    incidents = q.order_by(models.Incident.created_at.desc()).all()
    out = []
    for i in incidents:
        ev = i.event_id and db.query(models.Event).get(i.event_id)
        out.append({
            "incident_id": i.incident_id,
            "severity": i.severity,
            "title": i.title,
            "status": i.status,
            "risk_score": i.risk_score,
            "created_at": i.created_at,
            "user": ev.user.name if ev and ev.user else None,
            "device": ev.device.device_id if ev and ev.device else None,
            "destination": ev.destination.name if ev and ev.destination else None,
        })
    return out


@app.get("/api/incidents/{incident_id}")
def get_incident(incident_id: str, db: Session = Depends(get_db)):
    incident = db.query(models.Incident).filter_by(incident_id=incident_id).first()
    if not incident:
        raise HTTPException(404, "Incident not found")
    event = db.query(models.Event).get(incident.event_id)
    risk = db.query(models.RiskAssessment).filter_by(event_id=incident.event_id).first()
    from .engines.context_engine import build_context
    context = build_context(db, event)

    timeline = [
        {"time": event.timestamp, "label": f"{event.event_type.replace('_', ' ').title()} initiated"},
        {"time": event.timestamp, "label": "Policy evaluation completed"},
        {"time": event.timestamp, "label": f"Risk calculated: {incident.risk_score}/100 ({incident.severity})"},
        {"time": incident.created_at, "label": f"Incident {incident.incident_id} created"},
        {"time": incident.created_at, "label": "Manager notified"},
    ]

    return {
        "incident_id": incident.incident_id,
        "severity": incident.severity,
        "status": incident.status,
        "risk_score": incident.risk_score,
        "title": incident.title,
        "description": incident.description,
        "created_at": incident.created_at,
        "user": context["user"],
        "device": context["device"],
        "file": context["file"],
        "destination": context["destination"],
        "risk_breakdown": {
            "file_score": risk.file_score, "file_max": 30,
            "destination_score": risk.destination_score, "destination_max": 25,
            "user_score": risk.user_score, "user_max": 15,
            "volume_score": risk.volume_score, "volume_max": 10,
            "time_score": risk.time_score, "time_max": 10,
            "behavior_score": risk.behavior_score, "behavior_max": 10,
            "total": risk.score,
        } if risk else None,
        "reason": risk.reason if risk else [],
        "timeline": timeline,
    }


@app.patch("/api/incidents/{incident_id}")
def update_incident(incident_id: str, payload: schemas.IncidentUpdate, db: Session = Depends(get_db)):
    incident = db.query(models.Incident).filter_by(incident_id=incident_id).first()
    if not incident:
        raise HTTPException(404, "Incident not found")
    if payload.status:
        incident.status = payload.status
        if payload.status == "RESOLVED":
            incident.resolved_at = datetime.now(timezone.utc)
    if payload.assigned_to is not None:
        incident.assigned_to = payload.assigned_to
    incident.updated_at = datetime.now(timezone.utc)
    db.add(models.AuditLog(action="INCIDENT_UPDATED", resource_type="incident",
                            resource_id=incident_id, log_metadata={"status": incident.status}))
    db.commit()
    return {"incident_id": incident.incident_id, "status": incident.status}


# -------------------------------------------------------------------- users --
@app.get("/api/users")
def list_users(db: Session = Depends(get_db)):
    users = db.query(models.User).all()
    out = []
    for u in users:
        incident_count = (
            db.query(models.Incident).join(models.Event).filter(models.Event.user_id == u.id).count()
        )
        event_count = db.query(models.Event).filter(models.Event.user_id == u.id).count()
        out.append({
            "employee_id": u.employee_id, "name": u.name, "department": u.department,
            "role": u.role, "risk_level": u.risk_level,
            "incidents": incident_count, "events": event_count,
        })
    return out


@app.get("/api/users/{employee_id}")
def get_user(employee_id: str, db: Session = Depends(get_db)):
    u = db.query(models.User).filter_by(employee_id=employee_id).first()
    if not u:
        raise HTTPException(404, "User not found")
    events = db.query(models.Event).filter_by(user_id=u.id).order_by(models.Event.timestamp.desc()).limit(20).all()
    return {
        "employee_id": u.employee_id, "name": u.name, "department": u.department, "role": u.role,
        "risk_level": u.risk_level,
        "recent_activity": [{"event_type": e.event_type, "timestamp": e.timestamp,
                              "file_count": e.file_count} for e in events],
    }


# ----------------------------------------------------------------- devices --
@app.get("/api/devices")
def list_devices(db: Session = Depends(get_db)):
    devices = db.query(models.Device).all()
    return [{
        "device_id": d.device_id, "hostname": d.hostname,
        "user": d.user.name if d.user else None,
        "os": d.operating_system, "trust_status": d.trust_status,
        "agent_status": d.agent_status, "last_seen": d.last_seen,
    } for d in devices]


@app.get("/api/devices/{device_id}")
def get_device(device_id: str, db: Session = Depends(get_db)):
    d = db.query(models.Device).filter_by(device_id=device_id).first()
    if not d:
        raise HTTPException(404, "Device not found")
    events = db.query(models.Event).filter_by(device_id=d.id).order_by(models.Event.timestamp.desc()).limit(20).all()
    return {
        "device_id": d.device_id, "hostname": d.hostname, "os": d.operating_system,
        "user": d.user.name if d.user else None, "trust_status": d.trust_status,
        "agent_status": d.agent_status, "last_seen": d.last_seen,
        "recent_events": [{"event_type": e.event_type, "timestamp": e.timestamp} for e in events],
    }


# ------------------------------------------------------------------- files --
@app.get("/api/files")
def list_files(classification: str | None = None, db: Session = Depends(get_db)):
    q = db.query(models.FileAsset)
    if classification:
        q = q.filter(models.FileAsset.classification == classification)
    files = q.all()
    return [{
        "file_id": f.file_id, "name": f.name, "classification": f.classification,
        "owner": f.owner.name if f.owner else None, "protected": f.protected,
        "checksum": f.checksum, "size": f.size,
    } for f in files]


@app.get("/api/files/{file_id}")
def get_file(file_id: str, db: Session = Depends(get_db)):
    f = db.query(models.FileAsset).filter_by(file_id=file_id).first()
    if not f:
        raise HTTPException(404, "File not found")
    return {
        "file_id": f.file_id, "name": f.name, "classification": f.classification,
        "owner": f.owner.name if f.owner else None, "size": f.size,
        "checksum": f.checksum, "protected": f.protected, "path": f.path,
    }


# ---------------------------------------------------------------- policies --
@app.get("/api/policies")
def list_policies(db: Session = Depends(get_db)):
    policies = db.query(models.Policy).all()
    return [{
        "id": p.id, "name": p.name, "description": p.description,
        "file_classification": p.file_classification, "destination_type": p.destination_type,
        "destination_trust": p.destination_trust, "action": p.action,
        "severity": p.severity, "enabled": p.enabled,
    } for p in policies]


@app.post("/api/policies")
def create_policy(payload: schemas.PolicyIn, db: Session = Depends(get_db)):
    p = models.Policy(**payload.model_dump())
    db.add(p)
    db.commit()
    db.refresh(p)
    return {"id": p.id, "name": p.name}


@app.patch("/api/policies/{policy_id}")
def update_policy(policy_id: int, payload: schemas.PolicyUpdate, db: Session = Depends(get_db)):
    p = db.query(models.Policy).get(policy_id)
    if not p:
        raise HTTPException(404, "Policy not found")
    if payload.enabled is not None:
        p.enabled = payload.enabled
    if payload.action:
        p.action = payload.action
    if payload.severity:
        p.severity = payload.severity
    db.commit()
    return {"id": p.id, "enabled": p.enabled, "action": p.action, "severity": p.severity}


# ------------------------------------------------------------------ alerts --
@app.get("/api/alerts")
def list_alerts(db: Session = Depends(get_db)):
    alerts = db.query(models.Alert).order_by(models.Alert.sent_at.desc()).limit(50).all()
    out = []
    for a in alerts:
        incident = db.query(models.Incident).get(a.incident_id)
        out.append({
            "incident_id": incident.incident_id if incident else None,
            "channel": a.channel, "status": a.status, "sent_at": a.sent_at,
            "severity": incident.severity if incident else None,
        })
    return out


# -------------------------------------------------------------- audit logs --
@app.get("/api/audit-logs")
def list_audit_logs(q: str | None = None, db: Session = Depends(get_db)):
    query = db.query(models.AuditLog)
    if q:
        query = query.filter(models.AuditLog.action.ilike(f"%{q}%"))
    logs = query.order_by(models.AuditLog.timestamp.desc()).limit(100).all()
    return [{
        "timestamp": l.timestamp, "actor": l.actor_id and db.query(models.User).get(l.actor_id).name,
        "action": l.action, "resource_type": l.resource_type, "resource_id": l.resource_id,
    } for l in logs]


# ------------------------------------------------------------- analytics --
@app.get("/api/analytics/overview")
def analytics_overview(db: Session = Depends(get_db)):
    return {
        "total_events": db.query(models.Event).count(),
        "active_incidents": db.query(models.Incident).filter(
            models.Incident.status.notin_(["RESOLVED", "FALSE_POSITIVE"])
        ).count(),
        "critical_incidents": db.query(models.Incident).filter(
            models.Incident.severity == "CRITICAL",
            models.Incident.status.notin_(["RESOLVED", "FALSE_POSITIVE"]),
        ).count(),
        "protected_files": db.query(models.FileAsset).filter(models.FileAsset.protected == True).count(),
        "monitored_devices": db.query(models.Device).count(),
        "endpoints_online": db.query(models.Device).filter(models.Device.agent_status == "ONLINE").count(),
    }


@app.get("/api/analytics/risk")
def analytics_risk(db: Session = Depends(get_db)):
    counts = {"LOW": 0, "MEDIUM": 0, "HIGH": 0, "CRITICAL": 0}
    for (sev, cnt) in db.query(models.Incident.severity, func.count()).group_by(models.Incident.severity).all():
        counts[sev] = cnt
    return counts


# ---------------------------------------------------------------- simulation
@app.get("/api/simulation/scenarios")
def list_scenarios():
    return [{"key": k, **{kk: vv for kk, vv in v.items() if kk in ("label", "expected")}}
            for k, v in scenarios.SCENARIOS.items()]


@app.post("/api/simulation/run")
async def run_simulation(payload: schemas.SimulationRequest, db: Session = Depends(get_db)):
    scenario = scenarios.SCENARIOS.get(payload.scenario)
    if not scenario:
        raise HTTPException(404, "Unknown scenario")

    user = db.query(models.User).filter_by(employee_id=scenario["user_employee_id"]).first()
    device = db.query(models.Device).filter_by(device_id=scenario["device_id"]).first()
    file = db.query(models.FileAsset).filter_by(file_id=scenario["file_id"]).first()
    destination = db.query(models.Destination).filter_by(destination_id=scenario["destination_id"]).first()

    event = models.Event(
        user_id=user.id, device_id=device.id, file_id=file.id, destination_id=destination.id,
        event_type=scenario["event_type"], process_name=scenario["process_name"],
        file_count=scenario["file_count"], bytes_transferred=scenario["bytes_transferred"],
        event_metadata={"simulated": True, "scenario": payload.scenario},
        timestamp=datetime.now(timezone.utc),
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    result = await _dispatch_event(db, event)
    return {
        "scenario": payload.scenario,
        "event_id": event.event_id,
        "risk_score": result["risk_result"].score,
        "severity": result["risk_result"].severity,
        "reasons": result["risk_result"].reason,
        "policy_action": result["policy_decision"].action,
        "policy_name": result["policy_decision"].policy_name,
        "incident_id": result["incident"].incident_id if result["incident"] else None,
    }


# -------------------------------------------------------------- websocket --
@app.websocket("/ws/security-events")
async def ws_security_events(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()  # prototype: client doesn't need to send anything
    except WebSocketDisconnect:
        manager.disconnect(websocket)


@app.get("/api/health")
def health():
    return {"status": "ok", "system_status": "PROTECTED"}
