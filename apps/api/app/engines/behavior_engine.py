"""
Behavior Engine (prototype heuristic)
--------------------------------------
Evaluates historical baseline behavior for an employee.
Maintains a clean operational baseline by filtering out abnormal outlier spikes,
and computes deviation multiples relative to standard baseline expectations.
"""
from statistics import mean
from sqlalchemy.orm import Session
from app.models import models

BASELINE_DAILY_FILES = 8  # Normal standard employee daily file transfer baseline


def evaluate_behavior(db: Session, event: models.Event) -> dict:
    history = (
        db.query(models.Event)
        .filter(models.Event.user_id == event.user_id, models.Event.id != event.id)
        .order_by(models.Event.timestamp.desc())
        .limit(50)
        .all()
    )

    # Filter out extreme mass exfiltration spikes when calculating normal daily baseline
    normal_transfers = [h.file_count or 1 for h in history if (h.file_count or 1) <= 25]
    if normal_transfers:
        avg_file_count = mean(normal_transfers)
    else:
        avg_file_count = BASELINE_DAILY_FILES

    destinations = [h.destination_id for h in history if h.destination_id]
    common_destination = max(set(destinations), key=destinations.count) if destinations else None

    avg_file_count = max(avg_file_count, 1.0)
    current_count = event.file_count or 1
    deviation = round(current_count / avg_file_count, 1)

    new_destination = bool(event.destination_id) and event.destination_id != common_destination
    anomalous = deviation >= 5.0 or (new_destination and current_count > avg_file_count * 2) or current_count >= 50

    return {
        "average_file_count": round(avg_file_count, 1),
        "current_file_count": current_count,
        "deviation_multiple": deviation,
        "new_destination": new_destination,
        "anomalous": anomalous,
        "sample_size": len(history),
    }
