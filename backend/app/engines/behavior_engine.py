"""
Behavior Engine (prototype heuristic)
======================================
Computes a simple per-user baseline from historical events and compares
current activity against it. This is explicitly a heuristic, NOT a
production ML model — the interface (context dict in, 0-100 score +
explanation out) is designed so a real model can be dropped in later
without changing any caller.
"""
from statistics import mean


def behavior_anomaly_score(context: dict, current_file_count: int) -> tuple[float, str]:
    recent = context["recent_events"]

    if len(recent) < 3:
        # Not enough history to judge — treat as mildly novel, not alarming.
        return 20.0, "Insufficient history to establish a baseline"

    daily_counts = [e.file_count for e in recent]
    baseline_avg = mean(daily_counts) if daily_counts else 1

    if baseline_avg <= 0:
        baseline_avg = 1

    deviation = current_file_count / baseline_avg

    if deviation <= 1.5:
        return 5.0, f"Volume in line with baseline (~{baseline_avg:.0f} files/event)"
    elif deviation <= 5:
        return 35.0, f"Volume {deviation:.1f}x higher than baseline"
    elif deviation <= 20:
        return 70.0, f"Volume {deviation:.1f}x higher than baseline"
    else:
        return 100.0, f"Volume {deviation:.1f}x normal — severe deviation from baseline"
