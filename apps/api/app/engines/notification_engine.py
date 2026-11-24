"""
Notification Engine
--------------------
Creates Alert records and Notification entries for the incident's manager
and Security Operations Center (SOC). Broadcasts payloads over WebSockets.
"""
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models import models


def notify(db: Session, incident: models.Incident, enriched: dict) -> list[models.Alert]:
    user = enriched.get("user")
    recipients = []

    if user and user.manager_id:
        recipients.append((user.manager_id, user.manager_name or "Manager"))
    if incident.severity in ("HIGH", "CRITICAL"):
        recipients.append(("SEC-OPS", "Security Operations Team"))

    if not recipients:
        recipients.append(("SEC-OPS", "Security Operations Team"))

    alerts = []
    for recipient_id, recipient_name in recipients:
        alert = models.Alert(
            incident_id=incident.id,
            recipient_id=recipient_id,
            recipient_name=recipient_name,
            channel="DASHBOARD",
            status="SENT",
            sent_at=datetime.now(timezone.utc),
        )
        db.add(alert)
        alerts.append(alert)

    # Also create in-app SOC notification for the notification center
    notification = models.Notification(
        incident_id=incident.id,
        title=f"Security Incident Alert: {incident.incident_id}",
        message=f"{incident.severity} threat detected: {incident.title} (Score: {incident.risk_score}/100)",
        severity=incident.severity,
        recipient_id="SOC-ALL",
        recipient_name="All Analysts",
        is_read=False,
        created_at=datetime.now(timezone.utc),
    )
    db.add(notification)

    db.commit()
    for a in alerts:
        db.refresh(a)
    return alerts
