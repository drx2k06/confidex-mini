"""
Policy Engine
-------------
Evaluates an enriched event against the configurable policy table.
Policies are stored in the database, fully configurable by administrators.
The most specific matching enabled policy wins; if none match, the event defaults
to ALLOW/LOG at LOW severity.
"""
from sqlalchemy.orm import Session
from app.models import models


def _matches(policy: models.Policy, classification: str, dest_type: str, dest_trust: str,
             dev_trust: str, file_count: int) -> int:
    """Return a specificity score if the policy matches, else -1."""
    score = 0
    if policy.file_classification:
        if policy.file_classification != classification:
            return -1
        score += 1

    if policy.destination_type:
        if policy.destination_type != dest_type:
            return -1
        score += 1

    if policy.destination_trust:
        if policy.destination_trust != dest_trust:
            return -1
        score += 1

    if getattr(policy, "device_trust_required", None):
        if policy.device_trust_required != dev_trust:
            return -1
        score += 1

    if getattr(policy, "max_volume_files", None) and policy.max_volume_files > 0:
        if file_count < policy.max_volume_files:
            return -1
        score += 2  # Volume triggers carry high specificity

    return score


def evaluate_policy(db: Session, enriched: dict) -> dict:
    file = enriched.get("file")
    destination = enriched.get("destination")
    device = enriched.get("device")
    event = enriched.get("event")

    classification = file.classification if file else "INTERNAL"
    dest_type = destination.type if destination else "LOCAL"
    dest_trust = ("APPROVED" if destination and destination.approved else "UNKNOWN") if destination else "APPROVED"
    dev_trust = getattr(device, "trust_status", "APPROVED") if device else "APPROVED"
    file_count = event.file_count if event and event.file_count else 1

    policies = db.query(models.Policy).filter(models.Policy.enabled == True).all()  # noqa: E712

    best = None
    best_score = -1
    for p in policies:
        s = _matches(p, classification, dest_type, dest_trust, dev_trust, file_count)
        if s > best_score:
            best_score = s
            best = p

    if best is None or best_score < 0:
        return {
            "policy": None,
            "action": "ALLOW",
            "severity": "LOW",
            "matched": False,
        }

    return {
        "policy": best,
        "action": best.action,
        "severity": best.severity,
        "matched": True,
    }
