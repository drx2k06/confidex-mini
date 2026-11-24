"""
Risk Engine
-----------
Explainable, deterministic weighted risk-scoring engine.
Analyzes seven enriched context factors:
    1. File Sensitivity (28%)
    2. Destination Trust (23%)
    3. Volume Anomaly (16%)
    4. User Risk Profile (15%)
    5. Behavioral Anomaly (8%)
    6. Device Trust Status (5%)
    7. Temporal / Off-Hours Anomaly (5%)

Severity classification standards:
    0–24:   LOW
    25–49:  MEDIUM
    50–74:  HIGH
    75–100: CRITICAL
"""
from datetime import datetime, timezone
from typing import Dict, Any, List

WEIGHTS = {
    "file": 0.28,
    "destination": 0.23,
    "volume": 0.16,
    "user": 0.15,
    "behavior": 0.08,
    "device": 0.05,
    "time": 0.05,
}

FILE_SCORES = {
    "PUBLIC": 5,
    "INTERNAL": 25,
    "CONFIDENTIAL": 70,
    "HIGHLY_CONFIDENTIAL": 100,
}


def _file_score(file) -> float:
    if not file:
        return 15.0
    return float(FILE_SCORES.get(file.classification, 25))


def _destination_score(destination) -> float:
    if not destination:
        return 20.0
    if destination.approved and destination.trust_level == "APPROVED":
        base = 10.0
    elif destination.trust_level == "UNKNOWN":
        base = 75.0
    else:  # UNTRUSTED / ROGUE
        base = 90.0

    if destination.type in ("USB", "EXTERNAL"):
        base = min(100.0, base + 20.0)
    elif destination.type == "CLOUD" and not destination.approved:
        base = min(100.0, base + 15.0)

    return base


def _device_score(device) -> float:
    if not device:
        return 50.0
    trust = getattr(device, "trust_status", "APPROVED")
    is_managed = getattr(device, "is_managed", True)

    if trust == "APPROVED" and is_managed:
        return 10.0
    elif trust == "UNKNOWN" or not is_managed:
        return 65.0
    else:  # UNTRUSTED / ROGUE
        return 95.0


def _user_score(user, behavior) -> float:
    if not user:
        return 20.0
    base_map = {"LOW": 10.0, "MEDIUM": 35.0, "HIGH": 65.0, "CRITICAL": 90.0}
    base = base_map.get(user.risk_level, 20.0)
    if behavior and behavior.get("anomalous"):
        base = min(100.0, base + 15.0)
    return base


def _volume_score(event) -> float:
    count = event.file_count or 1
    bytes_tx = event.bytes_transferred or 0

    if count >= 300 or bytes_tx > 500_000_000:
        return 100.0
    elif count >= 100 or bytes_tx > 100_000_000:
        return 80.0
    elif count >= 20 or bytes_tx > 20_000_000:
        return 55.0
    elif count >= 5 or bytes_tx > 2_000_000:
        return 30.0
    elif count > 1:
        return 15.0
    return 5.0


def _time_score(event) -> float:
    # Check if metadata specifies simulated timestamp or off-hours
    metadata = getattr(event, "event_metadata", {}) or {}
    if metadata.get("off_hours") is True:
        return 90.0

    ts = event.timestamp
    if not ts:
        ts = datetime.now(timezone.utc)
    hour = ts.hour
    weekday = ts.weekday()

    score = 10.0
    if hour < 7 or hour >= 20:
        score += 80.0
    if weekday >= 5:
        score = min(100.0, score + 20.0)
    return min(100.0, score)


def _behavior_score(behavior) -> float:
    if not behavior:
        return 10.0
    dev = behavior.get("deviation_multiple", 1)
    if dev >= 30:
        return 100.0
    if dev >= 10:
        return 80.0
    if dev >= 5:
        return 55.0
    if dev >= 2:
        return 30.0
    return 10.0


def _severity(score: float) -> str:
    if score < 25.0:
        return "LOW"
    elif score < 50.0:
        return "MEDIUM"
    elif score < 75.0:
        return "HIGH"
    return "CRITICAL"


def calculate_risk(enriched: dict) -> dict:
    event = enriched["event"]
    file = enriched.get("file")
    destination = enriched.get("destination")
    device = enriched.get("device")
    user = enriched.get("user")
    behavior = enriched.get("behavior")

    raw_file = _file_score(file)
    raw_destination = _destination_score(destination)
    raw_device = _device_score(device)
    raw_user = _user_score(user, behavior)
    raw_volume = _volume_score(event)
    raw_time = _time_score(event)
    raw_behavior = _behavior_score(behavior)

    weighted_file = round(raw_file * WEIGHTS["file"], 2)
    weighted_destination = round(raw_destination * WEIGHTS["destination"], 2)
    weighted_device = round(raw_device * WEIGHTS["device"], 2)
    weighted_user = round(raw_user * WEIGHTS["user"], 2)
    weighted_volume = round(raw_volume * WEIGHTS["volume"], 2)
    weighted_time = round(raw_time * WEIGHTS["time"], 2)
    weighted_behavior = round(raw_behavior * WEIGHTS["behavior"], 2)

    total = (
        weighted_file
        + weighted_destination
        + weighted_device
        + weighted_user
        + weighted_volume
        + weighted_time
        + weighted_behavior
    )
    total = round(min(100.0, max(0.0, total)), 1)
    severity = _severity(total)

    reasons: List[str] = []
    if file and file.classification in ("CONFIDENTIAL", "HIGHLY_CONFIDENTIAL"):
        reasons.append(f"{file.classification.replace('_', ' ').title()} file classification involved")
    if destination:
        if not destination.approved or destination.trust_level != "APPROVED":
            reasons.append(f"Transfer to untrusted/unapproved destination ({destination.name} - {destination.type})")
        if destination.type in ("USB", "EXTERNAL"):
            reasons.append(f"External storage media ({destination.type}) vector detected")
    if device and (not getattr(device, "is_managed", True) or getattr(device, "trust_status", "APPROVED") != "APPROVED"):
        reasons.append(f"Device status alert: {device.hostname} is unmanaged or untrusted")
    if (event.file_count or 1) >= 20:
        reasons.append(f"High-volume data transfer ({event.file_count} files, {event.bytes_transferred:,} bytes)")
    if raw_time >= 80:
        reasons.append("Unusual off-hours activity detected outside standard operational window")
    if behavior and behavior.get("anomalous"):
        reasons.append(f"Behavioral anomaly: {behavior.get('deviation_multiple')}x above historical baseline")
    if user and user.risk_level in ("HIGH", "CRITICAL"):
        reasons.append(f"User account risk tier is flagged as {user.risk_level}")
    if not reasons:
        reasons.append("Routine transfer within standard policy limits and authorized context")

    return {
        "score": total,
        "severity": severity,
        "file_score": weighted_file,
        "destination_score": weighted_destination,
        "device_score": weighted_device,
        "user_score": weighted_user,
        "volume_score": weighted_volume,
        "time_score": weighted_time,
        "behavior_score": weighted_behavior,
        "reason": reasons,
        "weights": WEIGHTS,
        "factors": {
            "file": {"raw": raw_file, "weighted": weighted_file, "max": WEIGHTS["file"] * 100},
            "destination": {"raw": raw_destination, "weighted": weighted_destination, "max": WEIGHTS["destination"] * 100},
            "volume": {"raw": raw_volume, "weighted": weighted_volume, "max": WEIGHTS["volume"] * 100},
            "user": {"raw": raw_user, "weighted": weighted_user, "max": WEIGHTS["user"] * 100},
            "behavior": {"raw": raw_behavior, "weighted": weighted_behavior, "max": WEIGHTS["behavior"] * 100},
            "device": {"raw": raw_device, "weighted": weighted_device, "max": WEIGHTS["device"] * 100},
            "time": {"raw": raw_time, "weighted": weighted_time, "max": WEIGHTS["time"] * 100},
        },
    }
