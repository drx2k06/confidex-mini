"""
AI Security Analyst (placeholder)
----------------------------------
Architectural placeholder for a future LLM-backed security analyst.
Today this returns a deterministic, template-based assessment built
from the same inputs an LLM call would receive (incident, user/file/
destination context, historical events, risk score) so the module can
be swapped for a real model call without changing its call signature.

    assess(incident, enriched, risk) -> {
        summary, why_risky, evidence[], recommended_action, confidence
    }
"""


def assess(incident, enriched: dict, risk: dict) -> dict:
    file = enriched.get("file")
    destination = enriched.get("destination")
    user = enriched.get("user")
    behavior = enriched.get("behavior")
    event = enriched["event"]

    classification = file.classification.replace("_", " ").title() if file else "Unclassified"
    dest_desc = f"{destination.name} ({destination.type})" if destination else "an unresolved destination"

    summary = (
        f"This incident is classified as {incident.severity} because a {classification.lower()} "
        f"file was transferred to {dest_desc}."
    )
    if behavior and behavior.get("anomalous"):
        summary += (
            f" The transfer volume is {behavior.get('deviation_multiple')}x higher than "
            f"{user.name if user else 'the user'}'s normal activity."
        )

    evidence = list(risk.get("reason", []))
    evidence.append(f"Event type: {event.event_type}, {event.file_count} file(s), "
                     f"{event.bytes_transferred} bytes")

    recommended_action = (
        "Investigate immediately and verify whether the transfer was authorized."
        if incident.severity in ("HIGH", "CRITICAL")
        else "Review during routine audit; no immediate action required."
    )

    confidence = "HIGH" if behavior and behavior.get("anomalous") else "MEDIUM"

    return {
        "summary": summary,
        "why_risky": risk.get("reason", []),
        "evidence": evidence,
        "recommended_action": recommended_action,
        "confidence": confidence,
    }
