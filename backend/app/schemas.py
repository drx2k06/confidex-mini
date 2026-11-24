"""CONFIDEX — API request/response schemas."""
from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel, ConfigDict


class EventIn(BaseModel):
    user_employee_id: str
    device_id: str
    file_id: Optional[str] = None
    destination_id: Optional[str] = None
    event_type: str
    process_name: str = "explorer.exe"
    file_count: int = 1
    bytes_transferred: int = 0
    metadata: dict = {}


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    event_id: str
    event_type: str
    process_name: str
    timestamp: datetime
    file_count: int
    bytes_transferred: int


class RiskBreakdown(BaseModel):
    file_score: float
    destination_score: float
    user_score: float
    volume_score: float
    time_score: float
    behavior_score: float
    score: float
    severity: str
    reason: list[str]


class IncidentUpdate(BaseModel):
    status: Optional[str] = None
    assigned_to: Optional[int] = None


class PolicyIn(BaseModel):
    name: str
    description: str = ""
    file_classification: str = "ANY"
    destination_type: str = "ANY"
    destination_trust: str = "ANY"
    action: str = "ALERT"
    severity: str = "LOW"
    enabled: bool = True


class PolicyUpdate(BaseModel):
    enabled: Optional[bool] = None
    action: Optional[str] = None
    severity: Optional[str] = None


class SimulationRequest(BaseModel):
    scenario: str  # one of the scenario keys in engines/scenarios
