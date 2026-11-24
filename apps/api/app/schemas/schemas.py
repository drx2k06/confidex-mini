from typing import Optional, Any, Dict, List
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, field_validator


VALID_ROLES = {"ADMIN", "SECURITY_ANALYST", "VIEWER"}
VALID_STATUSES = {"OPEN", "INVESTIGATING", "ESCALATED", "RESOLVED", "CLOSED", "FALSE_POSITIVE"}
VALID_SEVERITIES = {"LOW", "MEDIUM", "HIGH", "CRITICAL"}
VALID_CLASSIFICATIONS = {"PUBLIC", "INTERNAL", "CONFIDENTIAL", "HIGHLY_CONFIDENTIAL"}
VALID_ACTIONS = {"ALLOW", "LOG", "ALERT", "ESCALATE", "BLOCK_SIMULATION"}
VALID_TRUST = {"APPROVED", "UNKNOWN", "REVOKED"}
VALID_USER_STATUS = {"ACTIVE", "SUSPENDED", "INACTIVE"}


class AuthLogin(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def clean_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if "@" not in cleaned or "." not in cleaned:
            raise ValueError("Invalid email format")
        return cleaned


class AuthRegister(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=8, max_length=128, description="Minimum 8 characters")
    name: str = Field(..., min_length=2, max_length=100)
    employee_id: Optional[str] = Field(None, max_length=50)
    department: Optional[str] = Field("Security Operations", max_length=100)
    role: Optional[str] = Field("SECURITY_ANALYST", max_length=50)

    @field_validator("email")
    @classmethod
    def clean_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if "@" not in cleaned or "." not in cleaned:
            raise ValueError("Invalid email format")
        return cleaned

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: Optional[str]) -> Optional[str]:
        if v and v.upper() not in VALID_ROLES:
            raise ValueError(f"Role must be one of {VALID_ROLES}")
        return v.upper() if v else "SECURITY_ANALYST"


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]


class EventIn(BaseModel):
    user_employee_id: str = Field(..., min_length=1, max_length=50)
    device_id: str = Field(..., min_length=1, max_length=50)
    file_id: Optional[str] = Field(None, max_length=50)
    destination_id: Optional[str] = Field(None, max_length=50)
    event_type: str = Field(..., min_length=1, max_length=50)
    process_name: Optional[str] = Field(None, max_length=100)
    file_count: int = Field(1, ge=1, le=100000)
    bytes_transferred: int = Field(0, ge=0)
    metadata: Dict[str, Any] = Field(default_factory=dict)


class PolicyIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    description: Optional[str] = Field(None, max_length=500)
    file_classification: Optional[str] = None
    destination_type: Optional[str] = None
    destination_trust: Optional[str] = None
    device_trust_required: Optional[str] = None
    max_volume_files: Optional[int] = Field(None, ge=1)
    action: str = Field(..., min_length=2, max_length=30)
    severity: str = Field(..., min_length=2, max_length=20)
    enabled: bool = True

    @field_validator("action")
    @classmethod
    def validate_action(cls, v: str) -> str:
        u = v.upper()
        if u not in VALID_ACTIONS:
            raise ValueError(f"Action must be one of {VALID_ACTIONS}")
        return u

    @field_validator("severity")
    @classmethod
    def validate_severity(cls, v: str) -> str:
        u = v.upper()
        if u not in VALID_SEVERITIES:
            raise ValueError(f"Severity must be one of {VALID_SEVERITIES}")
        return u


class PolicyUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=150)
    description: Optional[str] = Field(None, max_length=500)
    file_classification: Optional[str] = None
    destination_type: Optional[str] = None
    destination_trust: Optional[str] = None
    device_trust_required: Optional[str] = None
    max_volume_files: Optional[int] = Field(None, ge=1)
    action: Optional[str] = None
    severity: Optional[str] = None
    enabled: Optional[bool] = None

    @field_validator("action")
    @classmethod
    def validate_action(cls, v: Optional[str]) -> Optional[str]:
        if v and v.upper() not in VALID_ACTIONS:
            raise ValueError(f"Action must be one of {VALID_ACTIONS}")
        return v.upper() if v else None

    @field_validator("severity")
    @classmethod
    def validate_severity(cls, v: Optional[str]) -> Optional[str]:
        if v and v.upper() not in VALID_SEVERITIES:
            raise ValueError(f"Severity must be one of {VALID_SEVERITIES}")
        return v.upper() if v else None


class IncidentUpdate(BaseModel):
    status: Optional[str] = None
    assigned_to: Optional[str] = Field(None, max_length=100)
    resolution_notes: Optional[str] = Field(None, max_length=5000)

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v and v.upper() not in VALID_STATUSES:
            raise ValueError(f"Status must be one of {VALID_STATUSES}")
        return v.upper() if v else None


class InvestigationNoteIn(BaseModel):
    note: str = Field(..., min_length=1, max_length=5000)

    @field_validator("note")
    @classmethod
    def clean_note(cls, v: str) -> str:
        cleaned = v.strip().replace("\x00", "")
        if not cleaned:
            raise ValueError("Note cannot be empty or blank")
        return cleaned


class DeviceTrustUpdate(BaseModel):
    trust_status: str = Field(..., min_length=2, max_length=30)
    is_managed: Optional[bool] = None

    @field_validator("trust_status")
    @classmethod
    def validate_trust(cls, v: str) -> str:
        u = v.upper()
        if u not in VALID_TRUST:
            raise ValueError(f"Trust status must be one of {VALID_TRUST}")
        return u


class UserUpdate(BaseModel):
    role: Optional[str] = None
    status: Optional[str] = None
    department: Optional[str] = Field(None, max_length=100)
    risk_level: Optional[str] = None

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: Optional[str]) -> Optional[str]:
        if v and v.upper() not in VALID_ROLES:
            raise ValueError(f"Role must be one of {VALID_ROLES}")
        return v.upper() if v else None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v and v.upper() not in VALID_USER_STATUS:
            raise ValueError(f"Status must be one of {VALID_USER_STATUS}")
        return v.upper() if v else None


class SimulationRequest(BaseModel):
    scenario: str = Field(..., min_length=1, max_length=100)
