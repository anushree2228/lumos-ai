"""Unit tests for Real Data Policy enforcement and provenance rejection."""
import pytest
from datetime import datetime, timezone
from backend.core.provenance import validate_provenance_or_reject, calculate_sha256
from backend.core.constants import SourceType


def test_valid_provenance_accepted():
    sample_bytes = b"real authentic camera footage bytes"
    sample_hash = calculate_sha256(sample_bytes)

    valid_data = {
        "evidence_id": "EVID-CCTV-001",
        "case_id": "CASE-101",
        "source_type": SourceType.CCTV.value,
        "source_name": "Axis Camera CAM-04",
        "source_uri_or_device_id": "rtsp://192.168.1.104/live",
        "acquisition_method": "LEGAL_CCTV_EXTRACTION",
        "original_timestamp": datetime.now(timezone.utc),
        "timestamp_timezone": "UTC",
        "content_hash_sha256": sample_hash,
        "raw_file_reference": "/storage/evidence/cam04.mp4",
        "collector": "Officer R. Davis",
        "authorization_reference": "WARR-2026-9921",
        "human_verified": False,
        "chain_of_custody_status": "INTACT"
    }

    is_valid, err, record = validate_provenance_or_reject(valid_data, sample_bytes)
    assert is_valid is True
    assert err is None
    assert record is not None
    assert record.content_hash_sha256 == sample_hash


def test_missing_authorization_rejected():
    sample_bytes = b"unauthorized media data"
    sample_hash = calculate_sha256(sample_bytes)

    invalid_data = {
        "evidence_id": "EVID-CCTV-002",
        "case_id": "CASE-101",
        "source_type": SourceType.CCTV.value,
        "source_name": "Axis Camera CAM-04",
        "source_uri_or_device_id": "rtsp://192.168.1.104/live",
        "acquisition_method": "LEGAL_CCTV_EXTRACTION",
        "original_timestamp": datetime.now(timezone.utc),
        "timestamp_timezone": "UTC",
        "content_hash_sha256": sample_hash,
        "raw_file_reference": "/storage/evidence/cam04.mp4",
        "collector": "Officer R. Davis",
        "authorization_reference": "",  # Missing authorization!
        "human_verified": False,
        "chain_of_custody_status": "INTACT"
    }

    is_valid, err, record = validate_provenance_or_reject(invalid_data, sample_bytes)
    assert is_valid is False
    assert "REJECT evidence" in err


def test_tampered_hash_rejected():
    sample_bytes = b"original unmodified video stream"
    tampered_hash = "a" * 64

    data = {
        "evidence_id": "EVID-CCTV-003",
        "case_id": "CASE-101",
        "source_type": SourceType.CCTV.value,
        "source_name": "CAM-01",
        "source_uri_or_device_id": "cam01",
        "acquisition_method": "SECURE_INGEST",
        "original_timestamp": datetime.now(timezone.utc),
        "timestamp_timezone": "UTC",
        "content_hash_sha256": tampered_hash,  # Tampered hash
        "raw_file_reference": "/storage/cam01.mp4",
        "collector": "Investigator",
        "authorization_reference": "AUTH-1234"
    }

    is_valid, err, record = validate_provenance_or_reject(data, sample_bytes)
    assert is_valid is False
    assert "hash mismatch" in err
