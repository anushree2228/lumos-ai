"""Pydantic request and response schemas for REST API."""
from datetime import datetime
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from backend.core.constants import (
    ObservationStatus, SourceType, CameraStatus, VerificationStatus,
    RoleEnum, ContradictionSeverity, LeadPriority
)


class CaseCreate(BaseModel):
    title: str = Field(..., example="Field Test Investigation - Alpha Sector")
    authorization_type: str = Field(..., example="INVESTIGATOR_WARRANT")
    authorization_reference: str = Field(..., example="WARR-2026-0881")
    authorized_sources: List[str] = Field(default=["CCTV", "GPS", "WITNESS", "PUBLIC_RSS"])
    created_by: str = Field(..., example="Lead Investigator")
    retention_policy: str = Field(default="90_DAYS_LEGAL_HOLD")
    notes: Optional[str] = None


class SubjectCreate(BaseModel):
    full_name: str
    age: Optional[int] = None
    gender: Optional[str] = None
    height_cm: Optional[float] = None
    clothing_description: Optional[str] = None
    identifying_features: Optional[str] = None
    last_seen_time: Optional[datetime] = None
    last_seen_location_name: Optional[str] = None


class CameraCreate(BaseModel):
    camera_name: str
    rtsp_uri: Optional[str] = None
    onvif_uri: Optional[str] = None
    latitude: float
    longitude: float
    orientation: float = 0.0
    field_of_view: float = 70.0
    timezone: str = "UTC"
    location_description: Optional[str] = None
    authorization_reference: str


class WitnessStatementCreate(BaseModel):
    witness_name: str
    contact_reference: Optional[str] = None
    relationship: Optional[str] = None
    interview_timestamp: datetime
    interviewer: str
    authorization_reference: str
    statement_text: str


class ObservationVerifyRequest(BaseModel):
    verification_status: VerificationStatus
    verification_notes: Optional[str] = None


class AssistantQueryRequest(BaseModel):
    question: str


class LoginRequest(BaseModel):
    username: str
    password: str
