"""
CONFIDEX Endpoint Agent Simulator (prototype)
----------------------------------------------
A safe, local stand-in for a real OS-specific endpoint agent. It does not
touch the host filesystem, USB stack, or network -- it only sends
normalized security events to the CONFIDEX API, exactly the shape a real
agent would send from POST /api/events. Point a future Windows/macOS/
Linux agent at the same endpoint to replace this simulator without any
backend changes.

Usage:
    python client.py normal_copy
    python client.py insider_exfiltration
    python client.py --list
"""
import sys
import time
import json
import urllib.request

API_BASE = "http://localhost:8000/api"

SCENARIO_KEYS = [
    "normal_copy",
    "confidential_to_approved_network",
    "confidential_to_unknown_usb",
    "highly_confidential_to_unknown_usb",
    "insider_exfiltration",
]


def run_scenario(key: str):
    body = json.dumps({"scenario": key}).encode()
    req = urllib.request.Request(
        f"{API_BASE}/simulation/run", data=body,
        headers={"Content-Type": "application/json"}, method="POST",
    )
    with urllib.request.urlopen(req) as resp:
        result = json.loads(resp.read())
    risk = result["risk"]
    print(f"[{key}] risk={risk['score']} severity={risk['severity']} "
          f"incident={'yes' if result['incident'] else 'no'}")


def main():
    if len(sys.argv) < 2 or sys.argv[1] == "--list":
        print("Available scenarios:")
        for k in SCENARIO_KEYS:
            print(f"  - {k}")
        return

    key = sys.argv[1]
    if key not in SCENARIO_KEYS:
        print(f"Unknown scenario '{key}'. Use --list to see options.")
        sys.exit(1)

    print(f"Simulating: {key} ...")
    time.sleep(0.3)
    run_scenario(key)


if __name__ == "__main__":
    main()
