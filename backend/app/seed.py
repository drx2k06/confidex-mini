"""CONFIDEX — seed data. Run with: python -m app.seed"""
from datetime import datetime, timedelta, timezone
from .database import SessionLocal, engine, Base
from . import models


def now():
    return datetime.now(timezone.utc)


def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    if db.query(models.User).count() > 0:
        print("Seed data already present — skipping.")
        db.close()
        return

    # --- Users -----------------------------------------------------------
    manager = models.User(
        employee_id="EMP100", name="Anita Rao", email="anita.rao@corp.example",
        department="Engineering", role="Engineering Manager", risk_level="LOW",
    )
    db.add(manager)
    db.flush()

    users_data = [
        ("EMP101", "Rahul Mehta", "Marketing", "Sales Executive"),
        ("EMP102", "Priya Nair", "Finance", "Finance Analyst"),
        ("EMP103", "Kevin Lee", "HR", "HR Manager"),
        ("EMP104", "Daniel Cruz", "Engineering", "Software Engineer"),
        ("EMP105", "Sara Ahmed", "Engineering", "Intern"),
    ]
    users = {}
    for emp_id, name, dept, role in users_data:
        u = models.User(
            employee_id=emp_id, name=name, email=f"{name.split()[0].lower()}@corp.example",
            department=dept, role=role, manager_id=manager.id, risk_level="LOW",
        )
        db.add(u)
        db.flush()
        users[emp_id] = u
    users["EMP100"] = manager

    # --- Devices -----------------------------------------------------------
    devices_data = [
        ("PC-001", "WKS-RAHUL", "EMP101", "Windows 11", "10.0.4.11", "APPROVED", "ONLINE"),
        ("PC-002", "WKS-PRIYA", "EMP102", "Windows 11", "10.0.4.12", "APPROVED", "ONLINE"),
        ("PC-003", "WKS-KEVIN", "EMP103", "macOS 15", "10.0.4.13", "APPROVED", "ONLINE"),
        ("PC-042", "WKS-DANIEL", "EMP104", "Windows 11", "10.0.4.42", "APPROVED", "ONLINE"),
        ("PC-050", "WKS-SARA", "EMP105", "Windows 11", "10.0.4.50", "APPROVED", "WARNING"),
    ]
    devices = {}
    for did, hostname, emp, os_, ip, trust, agent in devices_data:
        d = models.Device(
            device_id=did, hostname=hostname, user_id=users[emp].id,
            operating_system=os_, ip_address=ip, trust_status=trust, agent_status=agent,
        )
        db.add(d)
        db.flush()
        devices[did] = d

    # --- Destinations -----------------------------------------------------
    dests_data = [
        ("DEST-NETWORK", "NETWORK", "Company-Network", "APPROVED", True),
        ("DEST-USB-001", "USB", "Approved-USB-001", "APPROVED", True),
        ("DEST-USB-002", "USB", "Approved-USB-002", "APPROVED", True),
        ("DEST-UNKNOWN-USB", "USB", "Unknown-USB-017", "UNKNOWN", False),
        ("DEST-CLOUD", "CLOUD", "Cloud-Drive", "UNKNOWN", False),
        ("DEST-EXTERNAL", "EXTERNAL", "External-Device", "BLOCKED", False),
    ]
    dests = {}
    for did, type_, name, trust, approved in dests_data:
        dst = models.Destination(destination_id=did, type=type_, name=name,
                                  trust_level=trust, approved=approved)
        db.add(dst)
        db.flush()
        dests[did] = dst

    # --- Files -----------------------------------------------------------
    files_data = [
        ("FILE-001", "Company_Brochure.pdf", "/shared/marketing/", "PUBLIC", "EMP101", 2_100_000),
        ("FILE-002", "Internal_Process.docx", "/shared/hr/", "INTERNAL", "EMP103", 450_000),
        ("FILE-003", "Project_Alpha.pdf", "/shared/engineering/", "CONFIDENTIAL", "EMP104", 5_200_000),
        ("FILE-004", "SourceCode.zip", "/repos/core/", "HIGHLY_CONFIDENTIAL", "EMP104", 128_000_000),
        ("FILE-005", "Financial_Model.xlsx", "/shared/finance/", "HIGHLY_CONFIDENTIAL", "EMP102", 3_400_000),
        ("FILE-006", "Customer_Data.csv", "/shared/finance/", "CONFIDENTIAL", "EMP102", 9_800_000),
        ("FILE-007", "Research_Data.csv", "/shared/engineering/", "CONFIDENTIAL", "EMP105", 6_100_000),
    ]
    for fid, name, path, cls, owner_emp, size in files_data:
        f = models.FileAsset(
            file_id=fid, name=name, path=path + name, classification=cls,
            owner_id=users[owner_emp].id, size=size,
            checksum=f"sha256:{fid.lower()}fakehash", protected=(cls != "PUBLIC"),
        )
        db.add(f)

    # --- Policies ----------------------------------------------------------
    policies = [
        dict(name="Public Data — Unrestricted", description="Public data can move anywhere.",
             file_classification="PUBLIC", destination_type="ANY", destination_trust="ANY",
             action="ALLOW", severity="LOW"),
        dict(name="Internal — Approved Network Only",
             description="Internal data may move freely on the approved corporate network.",
             file_classification="INTERNAL", destination_type="NETWORK", destination_trust="APPROVED",
             action="ALLOW", severity="LOW"),
        dict(name="Confidential USB Protection",
             description="Confidential data moving to an unknown USB device is a high-risk event.",
             file_classification="CONFIDENTIAL", destination_type="USB", destination_trust="UNKNOWN",
             action="ALERT", severity="HIGH"),
        dict(name="Highly Confidential USB Protection",
             description="Highly confidential data to an unknown USB device is always critical.",
             file_classification="HIGHLY_CONFIDENTIAL", destination_type="USB", destination_trust="UNKNOWN",
             action="ALERT", severity="CRITICAL"),
        dict(name="Highly Confidential — Blocked Device",
             description="Highly confidential data heading to a blocked/untrusted device is simulated-blocked.",
             file_classification="HIGHLY_CONFIDENTIAL", destination_type="EXTERNAL", destination_trust="BLOCKED",
             action="BLOCK_SIMULATION", severity="CRITICAL"),
        dict(name="Confidential — Approved Network",
             description="Confidential data may move to the approved network without alerting.",
             file_classification="CONFIDENTIAL", destination_type="NETWORK", destination_trust="APPROVED",
             action="ALLOW", severity="LOW"),
    ]
    for p in policies:
        db.add(models.Policy(**p))

    db.commit()

    # --- A little baseline history for EMP104 so the Behavior Engine has
    #     something realistic to compare the demo scenario against.
    daniel = users["EMP104"]
    pc042 = devices["PC-042"]
    net = dests["DEST-NETWORK"]
    src_file = db.query(models.FileAsset).filter_by(file_id="FILE-003").first()

    for i in range(10):
        ev = models.Event(
            user_id=daniel.id, device_id=pc042.id, file_id=src_file.id,
            destination_id=net.id, event_type="FILE_COPY", process_name="explorer.exe",
            timestamp=now() - timedelta(days=10 - i, hours=2),
            file_count=6 + (i % 3), bytes_transferred=4_000_000,
        )
        db.add(ev)
    db.commit()
    db.close()
    print("Seed data loaded.")


if __name__ == "__main__":
    seed()
