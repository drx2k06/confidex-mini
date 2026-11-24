"""
Risk Engine
===========
Independently-testable weighted risk scorer. Pure function:
(enriched context dict) -> RiskResult.

Weights (must sum to 1.0):
    File Sensitivity     30%
    Destination Risk     25%
    User Context         15%
    Transfer Volume      10%
    Time Anomaly         10%
    Behavioral Anomaly   10%
"""
from dataclasses import dataclass, field
from datetime import datetime, time

from .behavior_engine import behavior_anomaly_score

WEIGHTS = {
    "file": 0.30,
    "destination": 0.25,
    "user": 0.15,
    "volume": 0.10,
    "time": 0.10,
    "behavior": 0.10,
}

FILE_SENSITIVITY_SCORE = {
    "PUBLIC": 0,
    "INTERNAL": 25,
    "CONFIDENTIAL": 70,
    "HIGHLY_CONFIDENTIAL": 100,
}

DEST_TYPE_BASE = {
    "LOCAL": 5,
    "NETWORK": 20,
    "CLOUD": 55,
    "USB": 70,
    "EXTERNAL": 85,
}

DEST_TRUST_MULTIPLIER = {
    "APPROVED": 0.3,
    "UNKNOWN": 1.0,
    "BLOCKED": 1.3,
}

ROLE_RISK = {
    "Software Engineer": 55,
    "Finance Analyst": 60,
    "HR Manager": 50,
    "Sales Executive": 45,
    "Intern": 70,
    "IT Administrator": 65,
}


@dataclass
class RiskResult:
    file_score: float
    destination_score: float
    user_score: float
    volume_score: float
    time_score: float
    behavior_score: float
    score: float
    severity: str
    reason: list[str] = field(default_factory=list)


def severity_for(score: float) -> str:
    if score <= 30:
        return "LOW"
    if score <= 60:
        return "MEDIUM"
    if score <= 80:
        return "HIGH"
    return "CRITICAL"


def _volume_score(file_count: int, bytes_transferred: int) -> float:
    # Escalating scale — a handful of files is normal; hundreds is severe.
    if file_count <= 5:
        base = file_count * 4
    elif file_count <= 50:
        base = 20 + (file_count - 5) * 1.2
    else:
        base = min(100, 74 + (file_count - 50) * 0.06)
    # Large byte volume nudges the score up further.
    if bytes_transferred > 500_000_000:
        base = min(100, base + 15)
    elif bytes_transferred > 50_000_000:
        base = min(100, base + 5)
    return round(min(base, 100), 1)


def _time_score(timestamp: datetime) -> tuple[float, str]:
    t = timestamp.time()
    if time(9, 0) <= t <= time(18, 30):
        return 5.0, "Activity during normal business hours"
    if time(6, 0) <= t < time(9, 0) or time(18, 30) < t <= time(22, 0):
        return 35.0, "Activity slightly outside normal business hours"
    return 80.0, "Activity during unusual off-hours"


def calculate_risk(context: dict, timestamp: datetime) -> RiskResult:
    reasons: list[str] = []

    classification = context["file"]["classification"]
    file_score = FILE_SENSITIVITY_SCORE.get(classification, 40)
    reasons.append(f"{classification.replace('_', ' ').title()} file involved")

    dest_type = context["destination"]["type"]
    dest_trust = context["destination"]["trust_level"]
    dest_base = DEST_TYPE_BASE.get(dest_type, 50)
    dest_mult = DEST_TRUST_MULTIPLIER.get(dest_trust, 1.0)
    destination_score = round(min(dest_base * dest_mult, 100), 1)
    if not context["destination"]["approved"]:
        reasons.append(f"Destination not approved ({dest_type}, trust={dest_trust})")
    else:
        reasons.append(f"Destination is an approved {dest_type.lower()}")

    role = context["user"]["role"]
    user_score = ROLE_RISK.get(role, 40)

    file_count = context["transfer"]["file_count"]
    bytes_transferred = context["transfer"]["bytes_transferred"]
    volume_score = _volume_score(file_count, bytes_transferred)
    if file_count > 20:
        reasons.append(f"Large transfer volume ({file_count} files)")

    time_score, time_reason = _time_score(timestamp)
    if time_score >= 35:
        reasons.append(time_reason)

    behavior_score, behavior_reason = behavior_anomaly_score(context, file_count)
    if behavior_score >= 35:
        reasons.append(behavior_reason)

    total = (
        file_score * WEIGHTS["file"]
        + destination_score * WEIGHTS["destination"]
        + user_score * WEIGHTS["user"]
        + volume_score * WEIGHTS["volume"]
        + time_score * WEIGHTS["time"]
        + behavior_score * WEIGHTS["behavior"]
    )
    total = round(min(max(total, 0), 100), 1)

    return RiskResult(
        file_score=round(file_score * WEIGHTS["file"], 1),
        destination_score=round(destination_score * WEIGHTS["destination"], 1),
        user_score=round(user_score * WEIGHTS["user"], 1),
        volume_score=round(volume_score * WEIGHTS["volume"], 1),
        time_score=round(time_score * WEIGHTS["time"], 1),
        behavior_score=round(behavior_score * WEIGHTS["behavior"], 1),
        score=total,
        severity=severity_for(total),
        reason=reasons,
    )
