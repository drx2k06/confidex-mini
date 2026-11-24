"""
Predefined scenarios for the Simulation Center (section 24) and Demo Mode
(section 25). Each scenario references seeded entities by their public
IDs so `POST /api/simulation/run` can build a real Event row and run it
through the exact same pipeline as a live endpoint agent would.
"""

SCENARIOS = {
    "normal_internal_copy": {
        "label": "Normal Internal Copy",
        "expected": "LOW",
        "user_employee_id": "EMP101",
        "device_id": "PC-001",
        "file_id": "FILE-001",  # Company_Brochure.pdf (PUBLIC)
        "destination_id": "DEST-NETWORK",
        "event_type": "FILE_COPY",
        "process_name": "explorer.exe",
        "file_count": 2,
        "bytes_transferred": 1_200_000,
    },
    "confidential_to_approved_network": {
        "label": "Confidential → Approved Network",
        "expected": "LOW / MEDIUM",
        "user_employee_id": "EMP102",
        "device_id": "PC-002",
        "file_id": "FILE-003",  # Project_Alpha.pdf (CONFIDENTIAL)
        "destination_id": "DEST-NETWORK",
        "event_type": "NETWORK_TRANSFER",
        "process_name": "explorer.exe",
        "file_count": 3,
        "bytes_transferred": 8_500_000,
    },
    "confidential_to_unknown_usb": {
        "label": "Confidential → Unknown USB",
        "expected": "HIGH",
        "user_employee_id": "EMP103",
        "device_id": "PC-003",
        "file_id": "FILE-006",  # Customer_Data.csv (CONFIDENTIAL)
        "destination_id": "DEST-UNKNOWN-USB",
        "event_type": "USB_TRANSFER",
        "process_name": "explorer.exe",
        "file_count": 5,
        "bytes_transferred": 15_000_000,
    },
    "highly_confidential_to_unknown_usb": {
        "label": "Highly Confidential → Unknown USB",
        "expected": "CRITICAL",
        "user_employee_id": "EMP104",
        "device_id": "PC-042",
        "file_id": "FILE-004",  # SourceCode.zip (HIGHLY_CONFIDENTIAL)
        "destination_id": "DEST-UNKNOWN-USB",
        "event_type": "USB_TRANSFER",
        "process_name": "explorer.exe",
        "file_count": 12,
        "bytes_transferred": 90_000_000,
    },
    "insider_exfiltration": {
        "label": "487 Highly Confidential Files → Unknown USB",
        "expected": "CRITICAL",
        "user_employee_id": "EMP104",
        "device_id": "PC-042",
        "file_id": "FILE-004",  # SourceCode.zip (HIGHLY_CONFIDENTIAL)
        "destination_id": "DEST-UNKNOWN-USB",
        "event_type": "USB_TRANSFER",
        "process_name": "explorer.exe",
        "file_count": 487,
        "bytes_transferred": 640_000_000,
    },
}
