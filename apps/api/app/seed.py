"""
Seed data for CONFIDEX.
Initializes users, credentials, devices, files, egress destinations, DLP policies,
and baseline demonstration events.

Run with:  python -m app.seed
"""
import os
import sys
from datetime import datetime, timezone, timedelta
from app.core.database import Base, engine, SessionLocal
from app.core.security import (
    hash_password,
    is_production,
    is_demo_account,
    is_demo_password,
)
from app.models import models
from app.services.pipeline import run_pipeline
from app.services import simulation as sim


def now_utc():
    return datetime.now(timezone.utc)


DEFAULT_POLICIES_SPEC = [
    ("Public Data - Unrestricted Internal Sharing", "Allows low-risk public collateral to circulate freely.", "PUBLIC", None, None, None, None, "ALLOW", "LOW"),
    ("Internal Operational Documents - Approved Corporate Network", "Permits internal documents strictly within corporate network boundaries.", "INTERNAL", "NETWORK", "APPROVED", "APPROVED", None, "ALLOW", "LOW"),
    ("Confidential Data - Unknown USB Media Warning", "Raises an alert when confidential files are transferred to unverified USB drives.", "CONFIDENTIAL", "USB", "UNKNOWN", None, None, "ALERT", "HIGH"),
    ("Highly Confidential Data - Unknown USB Egress Escalation", "Immediate incident escalation upon unauthorized USB attachment with high-value assets.", "HIGHLY_CONFIDENTIAL", "USB", "UNKNOWN", None, None, "ALERT", "CRITICAL"),
    ("Confidential Data - Personal Cloud Storage Exfiltration Rule", "Detects uploads of protected datasets to unauthorized cloud storage providers.", "CONFIDENTIAL", "CLOUD", "UNKNOWN", None, None, "ALERT", "HIGH"),
    ("Bulk Exfiltration Shield (>20 Files)", "Flags mass data movement exceeding authorized batch volume thresholds.", None, None, None, None, 20, "ESCALATE", "CRITICAL"),
    ("Untrusted Device Access Prevention", "Alerts when unmanaged or non-compliant machines attempt egress operations.", None, None, None, "UNKNOWN", None, "ALERT", "HIGH"),
]


def seed_default_policies(db) -> int:
    """Seed baseline DLP policy rules idempotently without creating demo credentials."""
    if db.query(models.Policy).count() > 0:
        return 0
    for name, desc, cls, dtype, dtrust, devtrust, maxvol, action, sev in DEFAULT_POLICIES_SPEC:
        db.add(models.Policy(
            name=name,
            description=desc,
            file_classification=cls,
            destination_type=dtype,
            destination_trust=dtrust,
            device_trust_required=devtrust,
            max_volume_files=maxvol,
            action=action,
            severity=sev,
            enabled=True,
            created_at=now_utc(),
            updated_at=now_utc(),
        ))
    db.commit()
    return len(DEFAULT_POLICIES_SPEC)


def bootstrap_production():
    """
    Safe production initializer:
    - Never creates demo accounts or weak demo passwords.
    - Seeds baseline DLP policies if table is empty.
    - Optionally creates initial production ADMIN from BOOTSTRAP_ADMIN_EMAIL & BOOTSTRAP_ADMIN_PASSWORD.
    """
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        policies_added = seed_default_policies(db)
        admin_email = os.getenv("BOOTSTRAP_ADMIN_EMAIL", "").strip().lower()
        admin_password = os.getenv("BOOTSTRAP_ADMIN_PASSWORD", "")
        admin_name = os.getenv("BOOTSTRAP_ADMIN_NAME", "Security Administrator").strip()

        if admin_email and admin_password:
            if is_demo_account(admin_email) or is_demo_password(admin_password):
                raise RuntimeError("Refusing production bootstrap with demonstration email or password.")
            if len(admin_password) < 12:
                raise RuntimeError("BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters in production.")

            existing = db.query(models.User).filter(models.User.email == admin_email).first()
            if not existing:
                db.add(models.User(
                    employee_id="SOC-PROD-001",
                    name=admin_name,
                    email=admin_email,
                    password_hash=hash_password(admin_password),
                    department="Security Operations",
                    role="ADMIN",
                    job_title="SOC Administrator",
                    risk_level="LOW",
                    status="ACTIVE",
                    created_at=now_utc(),
                ))
                db.commit()
                print(f"Production ADMIN provisioned for {admin_email} (policies initialized: {policies_added}).")
            else:
                print(f"Production ADMIN {admin_email} already exists (policies initialized: {policies_added}).")
        else:
            print(f"Production bootstrap complete (policies initialized: {policies_added}). No demo accounts created.")
    finally:
        db.close()


def run(force: bool = False):
    if is_production():
        raise RuntimeError(
            "Refusing to seed demonstration accounts and default passwords when ENVIRONMENT=production. "
            "Use `python -m app.seed --production-bootstrap` instead."
        )

    if force:
        Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    if not force and db.query(models.User).count() > 0:
        print("Seed data already present. Use force=True to reset database.")
        db.close()
        return

    # 1. Seed SOC Administrators & Analysts
    soc_users_spec = [
        ("SOC-ADM", "Sarah Chen", "admin@confidex.soc", "Cybersecurity & Incident Response", "ADMIN", "Chief Information Security Officer", "LOW"),
        ("SOC-ANA", "Marcus Vance", "analyst@confidex.soc", "Security Operations Center", "SECURITY_ANALYST", "Lead Incident Responder", "LOW"),
        ("SOC-VIE", "Elena Rostova", "viewer@confidex.soc", "Compliance & Audit", "VIEWER", "External Security Auditor", "LOW"),
    ]
    for emp_id, name, email, dept, role, job_title, risk in soc_users_spec:
        pwd = "Admin@123" if role == "ADMIN" else ("Analyst@123" if role == "SECURITY_ANALYST" else "Viewer@123")
        u = models.User(
            employee_id=emp_id,
            name=name,
            email=email,
            password_hash=hash_password(pwd),
            department=dept,
            role=role,
            job_title=job_title,
            risk_level=risk,
            status="ACTIVE",
            created_at=now_utc(),
        )
        db.add(u)
    db.commit()

    # 2. Seed Monitored Employees
    users_spec = [
        ("EMP101", "Ava Martinez", "ava.martinez@acme-corp.example", "Marketing", "VIEWER", "Marketing Associate", "LOW"),
        ("EMP102", "Ben Carter", "ben.carter@acme-corp.example", "Finance", "VIEWER", "Financial Analyst", "LOW"),
        ("EMP103", "Chloe Nguyen", "chloe.nguyen@acme-corp.example", "Product Management", "VIEWER", "Product Director", "MEDIUM"),
        ("EMP104", "Daniel Osei", "daniel.osei@acme-corp.example", "Software Engineering", "VIEWER", "Senior Staff Engineer", "HIGH"),
        ("EMP105", "Elena Petrova", "elena.petrova@acme-corp.example", "Data & Research", "VIEWER", "Chief Data Scientist", "LOW"),
    ]
    users = {}
    for emp_id, name, email, dept, role, job_title, risk in users_spec:
        u = models.User(
            employee_id=emp_id,
            name=name,
            email=email,
            password_hash=hash_password("Employee@123"),
            department=dept,
            role=role,
            job_title=job_title,
            manager_id="SOC-ADM",
            manager_name="Sarah Chen",
            risk_level=risk,
            status="ACTIVE",
            created_at=now_utc(),
        )
        db.add(u)
        users[emp_id] = u
    db.commit()

    for u in users.values():
        db.refresh(u)

    # 3. Seed Monitored Endpoints & Devices
    devices_spec = [
        ("PC-001", "AVA-LAPTOP", "EMP101", "macOS 15.2 (Sonoma)", "10.0.4.11", "APPROVED", True),
        ("PC-002", "BEN-DESK", "EMP102", "Windows 11 Enterprise", "10.0.4.22", "APPROVED", True),
        ("PC-003", "CHLOE-MBP", "EMP103", "macOS 15.2 (Sonoma)", "10.0.4.33", "APPROVED", True),
        ("PC-042", "DAN-DEVBOX", "EMP104", "Ubuntu 24.04 LTS", "10.0.4.42", "APPROVED", True),
        ("PC-050", "ELENA-WS", "EMP105", "Ubuntu 24.04 LTS", "10.0.4.50", "APPROVED", True),
        ("PC-999", "UNKNOWN-DEV", "EMP104", "Windows 10 Unmanaged", "192.168.1.189", "UNKNOWN", False),
    ]
    devices = {}
    for dev_id, host, emp_id, os_name, ip, trust, managed in devices_spec:
        d = models.Device(
            device_id=dev_id,
            hostname=host,
            user_id=users[emp_id].id,
            operating_system=os_name,
            ip_address=ip,
            trust_status=trust,
            is_managed=managed,
            last_seen=now_utc(),
            agent_status="ONLINE",
            created_at=now_utc(),
        )
        db.add(d)
        devices[dev_id] = d
    db.commit()

    # 4. Seed Monitored Confidential Files
    files_spec = [
        ("Company_Brochure.pdf", "PUBLIC", "PDF", "EMP101", 1_200_000),
        ("Internal_Process.docx", "INTERNAL", "DOCX", "EMP102", 400_000),
        ("Project_Alpha.pdf", "CONFIDENTIAL", "PDF", "EMP103", 2_500_000),
        ("SourceCode.zip", "HIGHLY_CONFIDENTIAL", "ZIP", "EMP104", 5_829_102),
        ("Financial_Model.xlsx", "HIGHLY_CONFIDENTIAL", "XLSX", "EMP102", 900_000),
        ("Customer_Data.csv", "HIGHLY_CONFIDENTIAL", "CSV", "EMP103", 3_100_000),
        ("Research_Data.csv", "CONFIDENTIAL", "CSV", "EMP105", 1_800_000),
    ]
    for i, (name, cls, ftype, emp_id, size) in enumerate(files_spec):
        f = models.File(
            file_id=f"FILE-{901 + i}",
            name=name,
            path=f"/secure/repo/{name}",
            classification=cls,
            file_type=ftype,
            owner_id=users[emp_id].id,
            size=size,
            checksum=f"sha256:{i * 1234567:064x}"[:71],
            protected=True,
            created_at=now_utc(),
        )
        db.add(f)
    db.commit()

    # 5. Seed Egress Destinations
    destinations_spec = [
        ("Company-Network", "NETWORK", "Corporate Secure Share (SMB/NFS)", "APPROVED", True),
        ("Approved-USB-001", "USB", "IronKey Encrypted USB #001", "APPROVED", True),
        ("Approved-USB-002", "USB", "Kingston DT4000 Hardware Encrypted #002", "APPROVED", True),
        ("Unknown-USB-017", "USB", "Generic SanDisk USB Cruzer 017", "UNKNOWN", False),
        ("Cloud-Drive", "CLOUD", "Unauthorized Personal Cloud Storage", "UNKNOWN", False),
        ("External-Device", "EXTERNAL", "Unknown Mass Storage Device", "UNKNOWN", False),
    ]
    for dest_id, dtype, name, trust, approved in destinations_spec:
        db.add(models.Destination(
            destination_id=dest_id,
            type=dtype,
            name=name,
            trust_level=trust,
            approved=approved,
            created_at=now_utc(),
        ))
    db.commit()

    # 6. Seed Configurable Security Policies
    seed_default_policies(db)

    # 7. Seed Initial Baseline Events & Incidents for Immediate SOC Readiness
    print("Executing baseline simulation pipeline for realistic SOC initialization...")
    try:
        e1 = sim.build_event(db, "scenario_1_normal")
        run_pipeline(db, e1)

        e2 = sim.build_event(db, "scenario_2_usb_transfer")
        run_pipeline(db, e2)

        e3 = sim.build_event(db, "scenario_3_mass_exfiltration")
        run_pipeline(db, e3)
    except Exception as exc:
        print(f"Warning during baseline event generation: {exc}")

    print("Seed complete: SOC analysts, users, devices, files, egress destinations, policies, and initial telemetry created.")
    db.close()


if __name__ == "__main__":
    if "--production-bootstrap" in sys.argv:
        bootstrap_production()
    else:
        force_reset = "--force" in sys.argv
        run(force=force_reset)
