"""
Context Engine
==============
Input:  a raw Event row (already persisted, minimal fields).
Output: an "enriched security event" dict pulling in every related
        entity (user, department, role, manager, device + trust,
        file + classification, destination + trust, process,
        transfer volume, and recent historical behavior).

This is intentionally a pure, side-effect-free function of
(event, db session) -> dict so it can be unit tested in isolation
and later swapped for a richer implementation without touching the
Policy/Risk engines that consume its output.
"""
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import timedelta
from .. import models


def build_context(db: Session, event: models.Event) -> dict:
    user = event.user
    device = event.device
    file = event.file
    destination = event.destination

    # Recent historical activity (last 30 days) for this user, used by both
    # the context payload and the Behavior Engine.
    window_start = event.timestamp - timedelta(days=30)
    recent_events = (
        db.query(models.Event)
        .filter(models.Event.user_id == user.id, models.Event.timestamp >= window_start)
        .all()
    )

    return {
        "user": {
            "employee_id": user.employee_id,
            "name": user.name,
            "department": user.department,
            "role": user.role,
            "manager": user.manager.name if user.manager else None,
        },
        "device": {
            "device_id": device.device_id,
            "hostname": device.hostname,
            "os": device.operating_system,
            "trust_status": device.trust_status,
            "agent_status": device.agent_status,
        },
        "file": {
            "file_id": file.file_id if file else None,
            "name": file.name if file else event.event_metadata.get("file_name"),
            "classification": file.classification if file else event.event_metadata.get(
                "classification", "INTERNAL"
            ),
            "size": file.size if file else None,
        },
        "destination": {
            "destination_id": destination.destination_id if destination else None,
            "type": destination.type if destination else "UNKNOWN",
            "name": destination.name if destination else "Unknown destination",
            "trust_level": destination.trust_level if destination else "UNKNOWN",
            "approved": destination.approved if destination else False,
        },
        "process_name": event.process_name,
        "transfer": {
            "file_count": event.file_count,
            "bytes_transferred": event.bytes_transferred,
        },
        "historical_event_count_30d": len(recent_events),
        "recent_events": recent_events,
    }
