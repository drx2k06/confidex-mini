import uuid
import enum
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime, ForeignKey, JSON, Text
)
from sqlalchemy.orm import relationship
from app.core.database import Base


def now_utc():
    return datetime.now(timezone.utc)


def gen_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


class Classification(str, enum.Enum):
    PUBLIC = "PUBLIC"
    INTERNAL = "INTERNAL"
    CONFIDENTIAL = "CONFIDENTIAL"
    HIGHLY_CONFIDENTIAL = "HIGHLY_CONFIDENTIAL"


class DestinationType(str, enum.Enum):
    LOCAL = "LOCAL"
    NETWORK = "NETWORK"
    USB = "USB"
    CLOUD = "CLOUD"
    EXTERNAL = "EXTERNAL"


class Severity(str, enum.Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class PolicyAction(str, enum.Enum):
    ALLOW = "ALLOW"
    LOG = "LOG"
    ALERT = "ALERT"
    ESCALATE = "ESCALATE"
    BLOCK_SIMULATION = "BLOCK_SIMULATION"


class IncidentStatus(str, enum.Enum):
    OPEN = "OPEN"
    INVESTIGATING = "INVESTIGATING"
    ESCALATED = "ESCALATED"
    RESOLVED = "RESOLVED"
    CLOSED = "CLOSED"
    FALSE_POSITIVE = "FALSE_POSITIVE"


class UserRole(str, enum.Enum):
    ADMIN = "ADMIN"
    SECURITY_ANALYST = "SECURITY_ANALYST"
    VIEWER = "VIEWER"


class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, default=lambda: gen_id("USR"))
    employee_id = Column(String, unique=True, index=True)
    name = Column(String)
    email = Column(String, unique=True, index=True)
    password_hash = Column(String, nullable=True)
    department = Column(String)
    role = Column(String, default=UserRole.SECURITY_ANALYST.value)
    job_title = Column(String, nullable=True)
    manager_id = Column(String, nullable=True)
    manager_name = Column(String, nullable=True)
    risk_level = Column(String, default=Severity.LOW.value)
    status = Column(String, default="ACTIVE")
    created_at = Column(DateTime, default=now_utc)

    devices = relationship("Device", back_populates="user")
    files = relationship("File", back_populates="owner")


class Device(Base):
    __tablename__ = "devices"
    id = Column(String, primary_key=True, default=lambda: gen_id("DEV"))
    device_id = Column(String, unique=True, index=True)
    hostname = Column(String)
    user_id = Column(String, ForeignKey("users.id"))
    operating_system = Column(String)
    ip_address = Column(String)
    trust_status = Column(String, default="APPROVED")
    is_managed = Column(Boolean, default=True)
    last_seen = Column(DateTime, default=now_utc)
    agent_status = Column(String, default="ONLINE")
    created_at = Column(DateTime, default=now_utc)

    user = relationship("User", back_populates="devices")


class File(Base):
    __tablename__ = "files"
    id = Column(String, primary_key=True, default=lambda: gen_id("FILE"))
    file_id = Column(String, unique=True, index=True)
    name = Column(String)
    path = Column(String)
    classification = Column(String, default=Classification.INTERNAL.value)
    file_type = Column(String, nullable=True)
    owner_id = Column(String, ForeignKey("users.id"))
    size = Column(Integer, default=0)
    checksum = Column(String)
    protected = Column(Boolean, default=True)
    created_at = Column(DateTime, default=now_utc)

    owner = relationship("User", back_populates="files")


class Destination(Base):
    __tablename__ = "destinations"
    id = Column(String, primary_key=True, default=lambda: gen_id("DST"))
    destination_id = Column(String, unique=True, index=True)
    type = Column(String, default=DestinationType.LOCAL.value)
    name = Column(String)
    trust_level = Column(String, default="UNKNOWN")
    approved = Column(Boolean, default=False)
    created_at = Column(DateTime, default=now_utc)


class Event(Base):
    __tablename__ = "events"
    id = Column(String, primary_key=True, default=lambda: gen_id("EVT"))
    event_id = Column(String, unique=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), index=True)
    device_id = Column(String, ForeignKey("devices.id"), index=True)
    file_id = Column(String, ForeignKey("files.id"), nullable=True)
    destination_id = Column(String, ForeignKey("destinations.id"), nullable=True)
    event_type = Column(String)
    process_name = Column(String, nullable=True)
    timestamp = Column(DateTime, default=now_utc, index=True)
    file_count = Column(Integer, default=1)
    bytes_transferred = Column(Integer, default=0)
    event_metadata = Column(JSON, default=dict)


class Policy(Base):
    __tablename__ = "policies"
    id = Column(String, primary_key=True, default=lambda: gen_id("POL"))
    name = Column(String)
    description = Column(String, nullable=True)
    file_classification = Column(String, nullable=True)
    destination_type = Column(String, nullable=True)
    destination_trust = Column(String, nullable=True)
    device_trust_required = Column(String, nullable=True)
    max_volume_files = Column(Integer, nullable=True)
    action = Column(String, default=PolicyAction.LOG.value)
    severity = Column(String, default=Severity.LOW.value)
    enabled = Column(Boolean, default=True)
    created_at = Column(DateTime, default=now_utc)
    updated_at = Column(DateTime, default=now_utc, onupdate=now_utc)


class RiskAssessment(Base):
    __tablename__ = "risk_assessments"
    id = Column(String, primary_key=True, default=lambda: gen_id("RSK"))
    event_id = Column(String, ForeignKey("events.id"))
    score = Column(Float)
    severity = Column(String)
    file_score = Column(Float, default=0)
    destination_score = Column(Float, default=0)
    device_score = Column(Float, default=0)
    user_score = Column(Float, default=0)
    volume_score = Column(Float, default=0)
    time_score = Column(Float, default=0)
    behavior_score = Column(Float, default=0)
    reason = Column(JSON, default=list)
    created_at = Column(DateTime, default=now_utc)


class Incident(Base):
    __tablename__ = "incidents"
    id = Column(String, primary_key=True, default=lambda: gen_id("INC"))
    incident_id = Column(String, unique=True, index=True)
    event_id = Column(String, ForeignKey("events.id"), index=True)
    severity = Column(String, index=True)
    title = Column(String)
    description = Column(Text, nullable=True)
    status = Column(String, default=IncidentStatus.OPEN.value, index=True)
    risk_score = Column(Float)
    assigned_to = Column(String, nullable=True)
    resolution_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=now_utc, index=True)
    updated_at = Column(DateTime, default=now_utc, onupdate=now_utc)
    resolved_at = Column(DateTime, nullable=True)

    notes = relationship("InvestigationNote", back_populates="incident", cascade="all, delete-orphan", order_by="InvestigationNote.created_at.desc()")


class InvestigationNote(Base):
    __tablename__ = "investigation_notes"
    id = Column(String, primary_key=True, default=lambda: gen_id("NOT"))
    incident_id = Column(String, ForeignKey("incidents.id"), index=True)
    author_id = Column(String, nullable=True)
    author_name = Column(String)
    note = Column(Text)
    created_at = Column(DateTime, default=now_utc)

    incident = relationship("Incident", back_populates="notes")


class Alert(Base):
    __tablename__ = "alerts"
    id = Column(String, primary_key=True, default=lambda: gen_id("ALT"))
    incident_id = Column(String, ForeignKey("incidents.id"), nullable=True)
    recipient_id = Column(String, nullable=True)
    recipient_name = Column(String, nullable=True)
    channel = Column(String, default="DASHBOARD")
    status = Column(String, default="SENT")
    sent_at = Column(DateTime, default=now_utc)
    acknowledged_at = Column(DateTime, nullable=True)


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(String, primary_key=True, default=lambda: gen_id("NTF"))
    incident_id = Column(String, ForeignKey("incidents.id"), nullable=True, index=True)
    title = Column(String)
    message = Column(Text)
    severity = Column(String, default=Severity.LOW.value)
    recipient_id = Column(String, nullable=True)
    recipient_name = Column(String, nullable=True)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=now_utc)


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(String, primary_key=True, default=lambda: gen_id("AUD"))
    actor_id = Column(String, nullable=True, index=True)
    actor_name = Column(String, nullable=True)
    action = Column(String)
    resource_type = Column(String, nullable=True)
    resource_id = Column(String, nullable=True)
    audit_metadata = Column(JSON, default=dict)
    timestamp = Column(DateTime, default=now_utc, index=True)
