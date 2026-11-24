"""
Endpoint agent simulator scenarios. Mirrors apps/api/app/services/simulation.py
so the standalone agent (which POSTs to /api/events like a real endpoint agent
would) produces the same demo outcomes as the in-dashboard Simulation Center.
"""
SCENARIOS = {
    "normal_copy": dict(
        user_employee_id="EMP101", device_id="PC-001", event_type="FILE_COPY",
        process_name="explorer.exe", file_count=1, bytes_transferred=250_000,
    ),
    "confidential_to_unknown_usb": dict(
        user_employee_id="EMP103", device_id="PC-003", event_type="USB_TRANSFER",
        process_name="explorer.exe", file_count=6, bytes_transferred=4_200_000,
    ),
    "insider_exfiltration": dict(
        user_employee_id="EMP104", device_id="PC-042", event_type="USB_TRANSFER",
        process_name="explorer.exe", file_count=487, bytes_transferred=812_000_000,
    ),
}
