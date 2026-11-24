"""
The single place that runs the full security pipeline for one event:

    Event -> Context -> Policy -> Risk -> (Incident -> Notification)

Used by both POST /api/events and POST /api/simulation/run so the
demo and "real" ingestion paths are provably the same code.
"""
from sqlalchemy.orm import Session
from app.models import models
from app.engines import context_engine, policy_engine, risk_engine, incident_engine, notification_engine
from app.core.audit import log_action


def run_pipeline(db: Session, event: models.Event) -> dict:
    enriched = context_engine.enrich_event(db, event)
    policy_result = policy_engine.evaluate_policy(db, enriched)
    risk = risk_engine.calculate_risk(enriched)

    assessment = models.RiskAssessment(
        event_id=event.id,
        score=risk["score"],
        severity=risk["severity"],
        file_score=risk["file_score"],
        destination_score=risk["destination_score"],
        device_score=risk.get("device_score", 0),
        user_score=risk["user_score"],
        volume_score=risk["volume_score"],
        time_score=risk["time_score"],
        behavior_score=risk["behavior_score"],
        reason=risk["reason"],
    )
    db.add(assessment)
    db.commit()

    incident = None
    alerts = []
    if incident_engine.should_create_incident(policy_result, risk):
        incident = incident_engine.create_incident(db, enriched, policy_result, risk)
        alerts = notification_engine.notify(db, incident, enriched)
        user = enriched.get("user")
        log_action(
            db,
            actor_id=user.id if user else None,
            actor_name=user.name if user else "System Agent",
            action="INCIDENT_CREATED",
            resource_type="incident",
            resource_id=incident.id,
            metadata={"severity": incident.severity, "risk_score": incident.risk_score, "title": incident.title},
        )

    timeline = incident_engine.build_timeline(enriched, policy_result, incident)

    return {
        "event": event,
        "enriched": enriched,
        "policy_result": policy_result,
        "risk": risk,
        "incident": incident,
        "alerts": alerts,
        "timeline": timeline,
    }
