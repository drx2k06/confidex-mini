"""
Incident Engine
---------------
Turns a scored, policy-evaluated event into an Incident record once a
risk or action threshold is triggered, and constructs the chronological
investigation timeline.
"""
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models import models

INCIDENT_ACTIONS = {"ALERT", "ESCALATE", "BLOCK_SIMULATION"}
INCIDENT_SEVERITY_FLOOR = "MEDIUM"
SEVERITY_ORDER = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]


def _title_for(enriched: dict, risk: dict) -> str:
    file = enriched.get("file")
    destination = enriched.get("destination")
    classification = file.classification.replace("_", " ").title() if file else "Unclassified"
    dest = destination.name if destination else "Unknown Destination"
    return f"{classification} Data Movement to {dest}"


def should_create_incident(policy_result: dict, risk: dict) -> bool:
    if policy_result.get("action") in INCIDENT_ACTIONS:
        return True
    return SEVERITY_ORDER.index(risk["severity"]) >= SEVERITY_ORDER.index(INCIDENT_SEVERITY_FLOOR)


def create_incident(db: Session, enriched: dict, policy_result: dict, risk: dict) -> models.Incident:
    event = enriched["event"]
    now = datetime.now(timezone.utc)
    incident = models.Incident(
        incident_id=f"INC-{now.strftime('%Y%m%d')}-{event.id[-4:]}",
        event_id=event.id,
        severity=risk["severity"],
        title=_title_for(enriched, risk),
        description=" | ".join(risk.get("reason", [])),
        status="OPEN",
        risk_score=risk["score"],
        created_at=now,
        updated_at=now,
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)
    return incident


def build_timeline(enriched: dict, policy_result: dict, incident: models.Incident | None) -> list[dict]:
    event = enriched["event"]
    user = enriched.get("user")
    device = enriched.get("device")
    destination = enriched.get("destination")
    t = event.timestamp or datetime.now(timezone.utc)
    iso_time = t.isoformat()

    timeline = [
        {"time": iso_time, "label": f"User authenticated: {user.name if user else 'Unknown User'} ({user.department if user else 'General'})"},
        {"time": iso_time, "label": f"Endpoint host active: {device.hostname if device else 'Unknown Device'} [{device.ip_address if device else 'N/A'}]"},
        {"time": iso_time, "label": f"Transfer telemetry captured: {event.event_type} via {event.process_name or 'system'}"},
    ]
    if destination:
        timeline.append({"time": iso_time, "label": f"Egress destination resolved: {destination.name} (Type: {destination.type}, Trust: {destination.trust_level})"})
    if policy_result.get("matched") and policy_result.get("policy"):
        timeline.append({"time": iso_time, "label": f"Policy trigger fired: {policy_result['policy'].name} -> Action: {policy_result['action']}"})
    if incident:
        timeline.append({"time": iso_time, "label": f"Security Incident opened: {incident.incident_id} [{incident.severity} / Score: {incident.risk_score}]"})
        timeline.append({"time": iso_time, "label": "Real-time SOC notification dispatched via WebSocket feed"})
    return timeline
