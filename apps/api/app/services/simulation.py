"""
Simulation Center
-----------------
Defines the six demonstration scenarios from the specification.
Each scenario maps to a real event that is processed through the complete
CONFIDEX context, policy, risk, incident, and notification pipeline.
"""
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
from app.models import models

SCENARIOS = {
    "scenario_1_normal": {
        "label": "Scenario 1: Normal Internal Activity",
        "description": "An employee accesses and transfers an internal project brochure to an approved corporate network share during regular work hours.",
        "expected": "LOW (Risk < 25)",
        "user_employee_id": "EMP101",
        "device_id": "PC-001",
        "file_name": "Company_Brochure.pdf",
        "destination_id": "Company-Network",
        "event_type": "FILE_COPY",
        "process_name": "explorer.exe",
        "file_count": 1,
        "bytes_transferred": 250_000,
        "off_hours": False,
    },
    "scenario_2_usb_transfer": {
        "label": "Scenario 2: Suspicious USB Transfer",
        "description": "An employee copies sensitive project specifications to an unregistered, unknown USB thumb drive.",
        "expected": "HIGH (Risk 50-74)",
        "user_employee_id": "EMP103",
        "device_id": "PC-003",
        "file_name": "Project_Alpha.pdf",
        "destination_id": "Unknown-USB-017",
        "event_type": "USB_TRANSFER",
        "process_name": "explorer.exe",
        "file_count": 6,
        "bytes_transferred": 4_200_000,
        "off_hours": False,
    },
    "scenario_3_mass_exfiltration": {
        "label": "Scenario 3: Mass Data Exfiltration",
        "description": "Mass exfiltration event: 487 highly confidential source code archives copied to an untrusted external USB device.",
        "expected": "CRITICAL (Target Score: 87/100)",
        "user_employee_id": "EMP104",
        "device_id": "PC-042",
        "file_name": "SourceCode.zip",
        "destination_id": "Unknown-USB-017",
        "event_type": "USB_TRANSFER",
        "process_name": "robocopy.exe",
        "file_count": 487,
        "bytes_transferred": 812_000_000,
        "off_hours": False,
    },
    "scenario_4_after_hours": {
        "label": "Scenario 4: After-Hours Data Movement",
        "description": "A finance analyst initiates an off-hours transfer of confidential financial models at 02:30 AM outside normal operational windows.",
        "expected": "HIGH (Risk 50-74)",
        "user_employee_id": "EMP102",
        "device_id": "PC-002",
        "file_name": "Financial_Model.xlsx",
        "destination_id": "Unknown-USB-017",
        "event_type": "FILE_TRANSFER",
        "process_name": "powershell.exe",
        "file_count": 3,
        "bytes_transferred": 2_700_000,
        "off_hours": True,
    },
    "scenario_5_untrusted_cloud": {
        "label": "Scenario 5: Untrusted Cloud Destination",
        "description": "An employee uploads confidential customer data to an unauthorized personal cloud storage provider (e.g. personal Dropbox / Mega).",
        "expected": "HIGH (Risk 50-74)",
        "user_employee_id": "EMP103",
        "device_id": "PC-003",
        "file_name": "Customer_Data.csv",
        "destination_id": "Cloud-Drive",
        "event_type": "CLOUD_SYNC",
        "process_name": "chrome.exe",
        "file_count": 5,
        "bytes_transferred": 15_500_000,
        "off_hours": False,
    },
    "scenario_6_repeated_activity": {
        "label": "Scenario 6: Repeated Suspicious Activity",
        "description": "Rapid successive egress attempts: user previously flagged with elevated risk repeatedly attempts external transfers to untrusted destinations.",
        "expected": "CRITICAL (Risk 75-100)",
        "user_employee_id": "EMP104",
        "device_id": "PC-042",
        "file_name": "SourceCode.zip",
        "destination_id": "External-Device",
        "event_type": "EXTERNAL_TRANSFER",
        "process_name": "curl.exe",
        "file_count": 25,
        "bytes_transferred": 120_000_000,
        "off_hours": False,
    },
}


def build_event(db: Session, scenario_key: str) -> models.Event:
    if scenario_key not in SCENARIOS:
        raise ValueError(f"Unknown scenario: {scenario_key}")
    spec = SCENARIOS[scenario_key]

    user = db.query(models.User).filter(models.User.employee_id == spec["user_employee_id"]).first()
    device = db.query(models.Device).filter(models.Device.device_id == spec["device_id"]).first()
    file = db.query(models.File).filter(models.File.name == spec["file_name"]).first()
    destination = db.query(models.Destination).filter(
        models.Destination.destination_id == spec["destination_id"]
    ).first()

    if not (user and device and file and destination):
        raise ValueError("Simulation seed data missing -- please re-seed database.")

    # Calculate simulated timestamp: if off_hours, simulate 02:30 AM
    now = datetime.now(timezone.utc)
    if spec.get("off_hours"):
        # set to 02:30 AM UTC
        event_time = now.replace(hour=2, minute=30, second=15)
    else:
        event_time = now

    event = models.Event(
        event_id=f"EVT-{scenario_key.upper()[:12]}-{int(datetime.now().timestamp() * 1000) % 1000000}",
        user_id=user.id,
        device_id=device.id,
        file_id=file.id,
        destination_id=destination.id,
        event_type=spec["event_type"],
        process_name=spec["process_name"],
        file_count=spec["file_count"],
        bytes_transferred=spec["bytes_transferred"],
        timestamp=event_time,
        event_metadata={
            "simulated": True,
            "scenario": scenario_key,
            "off_hours": spec.get("off_hours", False),
            "label": spec["label"],
            "expected": spec["expected"],
        },
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event
