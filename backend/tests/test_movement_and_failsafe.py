"""Tests for critical movement reconstruction fail-safes, single observations, and contradictions."""
import pytest
import pytest_asyncio
import asyncio
from datetime import datetime, timezone, timedelta
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from backend.core.database import Base
from backend.core.constants import ObservationStatus, SourceType, ContradictionSeverity
from backend.models.models import Case, Evidence, Observation
from backend.routes.reconstruction import MovementReconstructionEngine
from backend.fusion.contradictions import ContradictionDetector
from backend.witnesses.extractor import WitnessClaimExtractor


@pytest_asyncio.fixture
async def test_db():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    SessionLocal = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    async with SessionLocal() as session:
        yield session
    await engine.dispose()


@pytest.mark.asyncio
async def test_critical_failsafe_zero_evidence(test_db: AsyncSession):
    """
    Requirement #50: Intentionally disconnect all sources / empty case.
    Expected output: 'No evidence received. Unable to reconstruct movement.'
    Must NOT fabricate a default path.
    """
    case_id = "CASE-ZERO-EVID"
    result = await MovementReconstructionEngine.reconstruct_movement(test_db, case_id)

    assert result["status"] == "NO_EVIDENCE"
    assert "No evidence received. Unable to reconstruct movement." in result["message"]
    assert result["candidate_routes"] == []
    assert result["last_confirmed_location"] is None


@pytest.mark.asyncio
async def test_critical_single_observation(test_db: AsyncSession):
    """
    Requirement #51: Feed only one confirmed CCTV observation.
    Expected: Outputs last confirmed location, does NOT invent future path.
    """
    case_id = "CASE-SINGLE-OBS"
    case = Case(
        case_id=case_id,
        title="Single Observation Test",
        authorization_type="WARRANT",
        authorization_reference="AUTH-1",
        created_by="Investigator"
    )
    test_db.add(case)

    obs_time = datetime(2026, 8, 27, 18, 32, 0, tzinfo=timezone.utc)
    evid = Evidence(
        evidence_id="EVID-CAM-04",
        case_id=case_id,
        source_type="CCTV",
        source_name="CAM-04",
        source_uri_or_device_id="cam-04",
        acquisition_method="AUTHORIZED_FEED",
        original_timestamp=obs_time,
        content_hash_sha256="b"*64,
        raw_file_reference="/storage/cam04.mp4",
        collector="Officer",
        authorization_reference="AUTH-1"
    )
    test_db.add(evid)

    obs = Observation(
        case_id=case_id,
        source_type="CCTV",
        source_id="CAM-04",
        evidence_id=evid.evidence_id,
        timestamp_start=obs_time,
        timestamp_end=obs_time,
        latitude=13.0827,
        longitude=80.2707,
        description="Confirmed sighting at north gate",
        confidence=1.0,
        status="CONFIRMED",
        human_verified=True
    )
    test_db.add(obs)
    await test_db.commit()

    result = await MovementReconstructionEngine.reconstruct_movement(test_db, case_id)
    assert result["status"] == "SINGLE_OBSERVATION"
    assert result["last_confirmed_location"] is not None
    assert result["last_confirmed_location"]["source_id"] == "CAM-04"
    assert result["candidate_routes"] == []  # No hallucinated route with single point


@pytest.mark.asyncio
async def test_contradictory_evidence_detection(test_db: AsyncSession):
    """
    Requirement #52: Provide conflicting observations (6 km away in 2 minutes).
    System must detect POTENTIAL CONTRADICTION (HIGH) and retain both observations.
    """
    case_id = "CASE-CONTRADICTION"
    case = Case(
        case_id=case_id,
        title="Contradiction Test",
        authorization_type="WARRANT",
        authorization_reference="AUTH-2",
        created_by="Investigator"
    )
    test_db.add(case)

    t1 = datetime(2026, 8, 27, 17, 5, 0, tzinfo=timezone.utc)
    t2 = datetime(2026, 8, 27, 17, 7, 0, tzinfo=timezone.utc)  # 2 minutes later

    ev1 = Evidence(
        evidence_id="EVID-WIT-1",
        case_id=case_id,
        source_type="WITNESS",
        source_name="Witness A",
        source_uri_or_device_id="wit-1",
        acquisition_method="INTERVIEW",
        original_timestamp=t1,
        content_hash_sha256="c"*64,
        raw_file_reference="/storage/wit1.txt",
        collector="Officer",
        authorization_reference="AUTH-2"
    )
    ev2 = Evidence(
        evidence_id="EVID-CCTV-2",
        case_id=case_id,
        source_type="CCTV",
        source_name="CAM-12",
        source_uri_or_device_id="cam-12",
        acquisition_method="FEED",
        original_timestamp=t2,
        content_hash_sha256="d"*64,
        raw_file_reference="/storage/cam12.mp4",
        collector="Officer",
        authorization_reference="AUTH-2"
    )
    test_db.add_all([ev1, ev2])

    # Location A: (13.0827, 80.2707)
    # Location B: ~6.5 km away (13.0300, 80.2400)
    obs1 = Observation(
        case_id=case_id,
        source_type="WITNESS",
        source_id="WIT-1",
        evidence_id=ev1.evidence_id,
        timestamp_start=t1,
        timestamp_end=t1,
        latitude=13.0827,
        longitude=80.2707,
        description="Witness statement at Central Station",
        confidence=0.75,
        status="DERIVED"
    )
    obs2 = Observation(
        case_id=case_id,
        source_type="CCTV",
        source_id="CAM-12",
        evidence_id=ev2.evidence_id,
        timestamp_start=t2,
        timestamp_end=t2,
        latitude=13.0300,
        longitude=80.2400,
        description="Candidate visual match at South Terminal",
        confidence=0.82,
        status="DERIVED"
    )
    test_db.add_all([obs1, obs2])
    await test_db.commit()

    contradictions = await ContradictionDetector.detect_contradictions(test_db, case_id)
    assert len(contradictions) >= 1
    assert contradictions[0].severity == ContradictionSeverity.HIGH.value
    assert contradictions[0].required_speed_kmh > 120.0  # Impossible speed


def test_witness_claim_null_preservation():
    """
    Requirement #10: Unknown values MUST remain null.
    """
    extractor = WitnessClaimExtractor()
    statement = "I think I saw him near the bus stand sometime after 4 PM."
    claims = extractor.extract_claims(statement)

    assert len(claims) == 1
    c = claims[0]
    assert c["location"] is not None  # 'bus stand'
    assert c["observed_time"] is not None  # 'after 4 PM'
    assert c["witness_certainty"] == "LOW"  # 'I think' marker
    # Null preservation:
    assert c["vehicle"] is None
    assert c["clothing"] is None
    assert c["companions"] is None
