"""
Context Engine
--------------
Input:  a raw Event row (already persisted, minimally populated)
Output: an "EnrichedEvent" dict carrying everything downstream engines need.

Resolves: user, department, role, manager, device, device trust, file,
file classification, destination, destination trust, process, transfer
volume, and a lightweight historical-behavior baseline (see behavior_engine).
"""
from sqlalchemy.orm import Session
from app.models import models
from app.engines.behavior_engine import evaluate_behavior


def enrich_event(db: Session, event: models.Event) -> dict:
    user = db.query(models.User).filter(models.User.id == event.user_id).first()
    device = db.query(models.Device).filter(models.Device.id == event.device_id).first()
    file = db.query(models.File).filter(models.File.id == event.file_id).first() if event.file_id else None
    destination = (
        db.query(models.Destination).filter(models.Destination.id == event.destination_id).first()
        if event.destination_id else None
    )

    behavior = evaluate_behavior(db, event)

    return {
        "event": event,
        "user": user,
        "device": device,
        "file": file,
        "destination": destination,
        "behavior": behavior,
    }
