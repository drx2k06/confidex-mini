"""CONFIDEX — Core ORM models (see docs/DATA_MODEL.md for field notes)."""
import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime, ForeignKey, JSON, Text
)
from sqlalchemy.orm import relationship
from .database import Base


def now():
    return datetime.now(timezone.utc)


def short_id(prefix):
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    employee_id = Column(String, unique=True, index=True)
    name = Column(String)
    email = Column(String)
    department = Column(String)
    role = Column(String)
    manager_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    risk_level = Column(String, default="LOW")
    status = Column(String, default="ACTIVE")
    created_at = Column(DateTime, default=now)

    manager = relationship("User", remote_side=[id])


class Device(Base):
    __tablename__ = "devices"
    id = Column(Integer, primary_key=True)
    device_id = Column(String, unique=True, index=True)
    hostname = Column(String)
    user_id = Column(Integer, ForeignKey("users.id"))
    operating_system = Column(String)
    ip_address = Column(String)
    trust_status = Column(String, default="APPROVED")  # APPROVED / UNKNOWN / BLOCKED
    agent_status = Column(String, default="ONLINE")     # ONLINE / WARNING / OFFLINE
    last_seen = Column(DateTime, default=now)
    created_at = Column(DateTime, default=now)

    user = relationship("User")


class FileAsset(Base):
    __tablename__ = "files"
    id = Column(Integer, primary_key=True)
    file_id = Column(String, unique=True, index=True)
    name = Column(String)
    path = Column(String)
    classification = Column(String)  # PUBLIC / INTERNAL / CONFIDENTIAL / HIGHLY_CONFIDENTIAL
    owner_id = Column(Integer, ForeignKey("users.id"))
    size = Column(Integer, default=0)
    checksum = Column(String)
    protected = Column(Boolean, default=True)
    created_at = Column(DateTime, default=now)

    owner = relationship("User")


class Destination(Base):
    __tablename__ = "destinations"
    id = Column(Integer, primary_key=True)
    destination_id = Column(String, unique=True, index=True)
    type = Column(String)  # LOCAL / NETWORK / USB / CLOUD / EXTERNAL
    name = Column(String)
    trust_level = Column(String, default="UNKNOWN")  # APPROVED / UNKNOWN / BLOCKED
    approved = Column(Boolean, default=False)
    created_at = Column(DateTime, default=now)


class Event(Base):
    __tablename__ = "events"
    id = Column(Integer, primary_key=True)
    event_id = Column(String, unique=True, index=True, default=lambda: short_id("EVT"))
    user_id = Column(Integer, ForeignKey("users.id"))
    device_id = Column(Integer, ForeignKey("devices.id"))
    file_id = Column(Integer, ForeignKey("files.id"), nullable=True)
    destination_id = Column(Integer, ForeignKey("destinations.id"), nullable=True)
    event_type = Column(String)  # FILE_COPY / FILE_MOVE / USB_CONNECTED / USB_TRANSFER / NETWORK_TRANSFER / CLOUD_UPLOAD
    process_name = Column(String, default="explorer.exe")
    timestamp = Column(DateTime, default=now)
    file_count = Column(Integer, default=1)
    bytes_transferred = Column(Integer, default=0)
    event_metadata = Column(JSON, default=dict)

    user = relationship("User")
    device = relationship("Device")
    file = relationship("FileAsset")
    destination = relationship("Destination")


class Policy(Base):
    __tablename__ = "policies"
    id = Column(Integer, primary_key=True)
    name = Column(String)
    description = Column(String, default="")
    file_classification = Column(String)   # or ANY
    destination_type = Column(String)      # or ANY
    destination_trust = Column(String)     # or ANY
    action = Column(String)                # ALLOW / LOG / ALERT / ESCALATE / BLOCK_SIMULATION
    severity = Column(String, default="LOW")
    enabled = Column(Boolean, default=True)
    created_at = Column(DateTime, default=now)


class RiskAssessment(Base):
    __tablename__ = "risk_assessments"
    id = Column(Integer, primary_key=True)
    event_id = Column(Integer, ForeignKey("events.id"))
    score = Column(Float)
    severity = Column(String)
    file_score = Column(Float)
    destination_score = Column(Float)
    user_score = Column(Float)
    volume_score = Column(Float)
    time_score = Column(Float)
    behavior_score = Column(Float)
    reason = Column(JSON, default=list)
    created_at = Column(DateTime, default=now)


class Incident(Base):
    __tablename__ = "incidents"
    id = Column(Integer, primary_key=True)
    incident_id = Column(String, unique=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id"))
    severity = Column(String)
    title = Column(String)
    description = Column(Text)
    status = Column(String, default="OPEN")  # OPEN/ACKNOWLEDGED/INVESTIGATING/RESOLVED/FALSE_POSITIVE
    risk_score = Column(Float)
    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True)
    policy_action = Column(String, default="ALERT")
    created_at = Column(DateTime, default=now)
    updated_at = Column(DateTime, default=now)
    resolved_at = Column(DateTime, nullable=True)


class Alert(Base):
    __tablename__ = "alerts"
    id = Column(Integer, primary_key=True)
    incident_id = Column(Integer, ForeignKey("incidents.id"))
    recipient_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    channel = Column(String, default="DASHBOARD")  # DASHBOARD / EMAIL_SIM / SLACK_SIM
    status = Column(String, default="SENT")
    sent_at = Column(DateTime, default=now)
    acknowledged_at = Column(DateTime, nullable=True)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True)
    actor_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String)
    resource_type = Column(String)
    resource_id = Column(String)
    log_metadata = Column(JSON, default=dict)
    timestamp = Column(DateTime, default=now)
