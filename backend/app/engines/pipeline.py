"""
The single place that wires:
  Event -> Context Engine -> Policy Engine -> Risk Engine -> Incident Engine
                                                             -> Notification Engine
together. Both the real /api/events endpoint and the Simulation Engine
call this so there is exactly one code path for "what happens when an
event arrives" — the simulator never fakes downstream results.
"""
from sqlalchemy.orm import Session
from .. import models
from . import context_engine, policy_engine, risk_engine, incident_engine


def run_pipeline(db: Session, event: models.Event) -> dict:
    context = context_engine.build_context(db, event)
    policy_decision = policy_engine.evaluate_policies(db, context)
    risk_result = risk_engine.calculate_risk(context, event.timestamp)

    incident = incident_engine.maybe_create_incident(
        db, event, context, policy_decision, risk_result
    )

    alerts = []
    if incident:
        manager_id = event.user.manager_id if event.user else None
        alerts = incident_engine.notify(db, incident, manager_id)

    return {
        "event": event,
        "context": context,
        "policy_decision": policy_decision,
        "risk_result": risk_result,
        "incident": incident,
        "alerts": alerts,
    }
