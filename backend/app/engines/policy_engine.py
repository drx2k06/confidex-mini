"""
Policy Engine
=============
Evaluates an enriched event context against the configurable policies
stored in the database (never hard-coded into the frontend). Policies
are matched on file classification / destination type / destination
trust, each of which may be the wildcard "ANY". The most specific
matching enabled policy with the highest severity wins; if no policy
matches, we fall back to a safe default of LOG.
"""
from dataclasses import dataclass
from sqlalchemy.orm import Session
from .. import models

SEVERITY_ORDER = {"LOW": 0, "MEDIUM": 1, "HIGH": 2, "CRITICAL": 3}


@dataclass
class PolicyDecision:
    action: str
    severity: str
    policy_name: str | None


def _matches(policy: models.Policy, context: dict) -> bool:
    if not policy.enabled:
        return False
    if policy.file_classification not in ("ANY", context["file"]["classification"]):
        return False
    if policy.destination_type not in ("ANY", context["destination"]["type"]):
        return False
    if policy.destination_trust not in ("ANY", context["destination"]["trust_level"]):
        return False
    return True


def evaluate_policies(db: Session, context: dict) -> PolicyDecision:
    policies = db.query(models.Policy).all()
    matches = [p for p in policies if _matches(p, context)]

    if not matches:
        return PolicyDecision(action="LOG", severity="LOW", policy_name=None)

    # Prefer the most severe matching policy (most specific real-world intent).
    best = max(matches, key=lambda p: SEVERITY_ORDER.get(p.severity, 0))
    return PolicyDecision(action=best.action, severity=best.severity, policy_name=best.name)
