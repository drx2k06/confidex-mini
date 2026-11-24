"""
Incident Engine + Notification Engine
======================================
Incident Engine: turns a (event, context, policy decision, risk result)
tuple into a persisted Incident when the risk/policy threshold warrants
one, plus an audit log entry.

Notification Engine: given a freshly created incident, creates Alert
records (simulated manager/security notification) and returns a
broadcast-ready payload for the WebSocket layer. No real email/SMS is
sent — this is explicitly a simulation per the privacy requirements.
"""
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from .. import models

ALERTING_ACTIONS = {"ALERT", "ESCALATE", "BLOCK_SIMULATION"}
INCIDENT_SEVERITY_THRESHOLD = {"MEDIUM", "HIGH", "CRITICAL"}


def maybe_create_incident(
    db: Session,
    event: models.Event,
    context: dict,
    policy_decision,
    risk_result,
) -> models.Incident | None:
    should_create = (
        policy_decision.action in ALERTING_ACTIONS
        or risk_result.severity in INCIDENT_SEVERITY_THRESHOLD
    )
    if not should_create:
        db.add(models.AuditLog(
            actor_id=event.user_id,
            action="EVENT_LOGGED",
            resource_type="event",
            resource_id=event.event_id,
            log_metadata={"policy_action": policy_decision.action, "risk": risk_result.score},
        ))
        db.commit()
        return None

    incident_id = f"INC-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{event.id:04d}"
    classification = context["file"]["classification"].replace("_", " ").title()
    dest_name = context["destination"]["name"]

    incident = models.Incident(
        incident_id=incident_id,
        event_id=event.id,
        severity=risk_result.severity,
        title=f"{classification} Data Transfer to {dest_name}",
        description=(
            f"{context['user']['name']} ({context['user']['employee_id']}) attempted a "
            f"{event.event_type.replace('_', ' ').lower()} of {event.file_count} file(s) "
            f"({context['file']['classification']}) to {dest_name} "
            f"({context['destination']['type']}, trust={context['destination']['trust_level']})."
        ),
        status="OPEN",
        risk_score=risk_result.score,
        policy_action=policy_decision.action,
    )
    db.add(incident)
    db.flush()

    db.add(models.RiskAssessment(
        event_id=event.id,
        score=risk_result.score,
        severity=risk_result.severity,
        file_score=risk_result.file_score,
        destination_score=risk_result.destination_score,
        user_score=risk_result.user_score,
        volume_score=risk_result.volume_score,
        time_score=risk_result.time_score,
        behavior_score=risk_result.behavior_score,
        reason=risk_result.reason,
    ))

    db.add(models.AuditLog(
        actor_id=event.user_id,
        action="INCIDENT_CREATED",
        resource_type="incident",
        resource_id=incident_id,
        log_metadata={"severity": risk_result.severity, "risk": risk_result.score},
    ))

    db.commit()
    db.refresh(incident)
    return incident


def notify(db: Session, incident: models.Incident, manager_id: int | None) -> list[models.Alert]:
    alerts = []
    recipients = [r for r in {manager_id} if r]
    if not recipients:
        recipients = [None]
    for recipient in recipients:
        alert = models.Alert(
            incident_id=incident.id,
            recipient_id=recipient,
            channel="DASHBOARD",
            status="SENT",
        )
        db.add(alert)
        alerts.append(alert)
    db.commit()
    for a in alerts:
        db.refresh(a)
    return alerts
