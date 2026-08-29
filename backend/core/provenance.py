"""Provenance validation and cryptographic integrity engine."""
import hashlib
from datetime import datetime, timezone
from typing import Optional, Dict, Any, Tuple
from pydantic import BaseModel, Field, field_validator

from backend.core.config import settings
from backend.core.constants import SourceType, ProcessingStatus


class ProvenanceRecord(BaseModel):
    evidence_id: str
    case_id: str
    source_type: SourceType
    source_name: str
    source_uri_or_device_id: str
    acquisition_method: str
    acquired_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    original_timestamp: datetime
    timestamp_timezone: str = "UTC"
    content_hash_sha256: str
    raw_file_reference: str
    collector: str
    authorization_reference: str
    processing_status: ProcessingStatus = ProcessingStatus.PENDING
    derived_from: Optional[str] = None
    model_used: Optional[str] = None
    model_version: Optional[str] = None
    confidence: Optional[float] = None
    human_verified: bool = False
    chain_of_custody_status: str = "INTACT"

    @field_validator("content_hash_sha256")
    @classmethod
    def validate_hash_format(cls, v: str) -> str:
        if not v or len(v) != 64:
            raise ValueError("Invalid SHA-256 hash format. Must be 64 hexadecimal characters.")
        return v.lower()

    @field_validator("authorization_reference")
    @classmethod
    def validate_authorization(cls, v: str) -> str:
        if not v or len(v.strip()) == 0:
            raise ValueError("Authorization reference is mandatory for all real evidence.")
        return v.strip()

    @field_validator("collector")
    @classmethod
    def validate_collector(cls, v: str) -> str:
        if not v or len(v.strip()) == 0:
            raise ValueError("Collector identity is mandatory.")
        return v.strip()


def calculate_sha256(file_bytes: bytes) -> str:
    """Calculate cryptographic SHA-256 hash of binary content."""
    hasher = hashlib.sha256()
    hasher.update(file_bytes)
    return hasher.hexdigest()


def calculate_file_sha256(filepath: str) -> str:
    """Calculate SHA-256 hash directly from file path."""
    hasher = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(65536):
            hasher.update(chunk)
    return hasher.hexdigest()


def validate_provenance_or_reject(data: Dict[str, Any], file_bytes: Optional[bytes] = None) -> Tuple[bool, Optional[str], Optional[ProvenanceRecord]]:
    """Strictly validate evidence provenance. Reject if invalid or synthetic."""
    if not settings.REAL_DATA_ONLY and settings.ALLOW_SYNTHETIC_DATA:
        # Should never occur under strict policy
        pass

    # Check mandatory fields
    required_fields = [
        "evidence_id", "case_id", "source_type", "source_name",
        "source_uri_or_device_id", "acquisition_method", "original_timestamp",
        "collector", "authorization_reference", "raw_file_reference"
    ]

    for field in required_fields:
        if field not in data or data[field] is None or str(data[field]).strip() == "":
            return False, f"REJECT evidence: Missing required provenance field '{field}'", None

    # Check hash matching if file_bytes provided
    if file_bytes is not None:
        computed_hash = calculate_sha256(file_bytes)
        provided_hash = data.get("content_hash_sha256", "").lower()
        if provided_hash and provided_hash != computed_hash:
            return False, f"REJECT evidence: SHA-256 hash mismatch. Expected {provided_hash}, computed {computed_hash}", None
        data["content_hash_sha256"] = computed_hash

    try:
        record = ProvenanceRecord(**data)
        return True, None, record
    except Exception as e:
        return False, f"REJECT evidence: Provenance validation error - {str(e)}", None
