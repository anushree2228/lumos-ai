"""Interactive Mock Demonstration & Multi-Camera Person Spotting Simulation Engine.

Allows investigators and demonstration evaluators to upload ANY photo of a person
and immediately experience the end-to-end multimodal investigation pipeline:
1. Feature extraction & Re-ID vectorization.
2. Multi-camera CCTV surveillance grid spotting with bounding boxes and similarity scores.
3. Telecom cell tower ping & transit card corroboration.
4. Witness statement NLP claim extraction.
5. Contradiction detection (impossible transit speed flag).
6. Spatiotemporal route reconstruction & travel envelope.
7. Automated AI investigative lead generation.
"""
import os
import cv2
import shutil
import hashlib
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Dict, Any, Optional

from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete

from backend.core.config import settings
from backend.core.constants import (
    SourceType, CameraStatus, VerificationStatus, ObservationStatus,
    ProcessingStatus, RoleEnum, ContradictionSeverity, LeadPriority
)
from backend.core.database import get_db
from backend.models.models import (
    Case, CaseSubject, Evidence, Camera, Observation,
    Witness, WitnessStatement, WitnessClaim, CandidateRoute,
    Contradiction, InvestigativeLead, GraphNode, GraphEdge, generate_uuid
)
from backend.reid.extractor import ReIDExtractor
from backend.routes.reconstruction import MovementReconstructionEngine
from backend.geospatial.travel_envelope import TravelEnvelopeEngine
from backend.fusion.contradictions import ContradictionDetector
from backend.fusion.gap_analysis import GapAnalysisEngine
from backend.graph.builder import EvidenceGraphBuilder

router = APIRouter(prefix="/mock", tags=["mock-simulation"])

DEMO_CASE_ID = "CASE-DEMO-SIMULATION"


@router.post("/simulate")
async def run_mock_simulation(
    full_name: str = Form("Rahul Sharma"),
    age: Optional[str] = Form("24"),
    gender: Optional[str] = Form("Male"),
    clothing_description: str = Form("Navy blue hoodie, dark blue denim jeans, white sneakers, black backpack"),
    last_seen_location: str = Form("Central Railway Station North Exit"),
    last_seen_time_minutes_ago: Optional[str] = Form("60"),
    file: Optional[UploadFile] = File(None),
    preset_avatar: Optional[str] = Form(None),
    db: AsyncSession = Depends(get_db)
):
    """
    Run the end-to-end multi-camera investigation simulation.
    Accepts an uploaded portrait photo or a preset avatar.
    """
    try:
        minutes_ago = int(last_seen_time_minutes_ago) if last_seen_time_minutes_ago else 60
    except (ValueError, TypeError):
        minutes_ago = 60

    try:
        parsed_age = int(age) if age else 24
    except (ValueError, TypeError):
        parsed_age = 24

    base_time = datetime.now(timezone.utc) - timedelta(minutes=minutes_ago)

    # 1. Handle Reference Image
    import numpy as np
    image_bytes = None
    filename = "demo_subject.jpg"
    if file and file.filename:
        image_bytes = await file.read()
        safe_name = "".join(c for c in file.filename if c.isalnum() or c in "._-") or "uploaded.jpg"
        filename = f"demo_{safe_name}"
    
    settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    file_path = settings.STORAGE_DIR / filename
    ref_img = None

    if image_bytes and len(image_bytes) > 0:
        np_arr = np.frombuffer(image_bytes, np.uint8)
        ref_img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        if ref_img is not None:
            cv2.imwrite(str(file_path), ref_img)
        else:
            with open(file_path, "wb") as f:
                f.write(image_bytes)
            ref_img = cv2.imread(str(file_path))
    elif os.path.exists(file_path):
        ref_img = cv2.imread(str(file_path))

    if ref_img is None:
        ref_img = np.zeros((256, 128, 3), dtype=np.uint8)
        cv2.rectangle(ref_img, (20, 20), (108, 236), (45, 120, 210), -1)
        cv2.circle(ref_img, (64, 70), 30, (220, 180, 150), -1)
        cv2.imwrite(str(file_path), ref_img)

    # 2. Extract Re-ID Features
    reid = ReIDExtractor()
    features = reid.extract_features(ref_img)
    ref_embedding = features["embedding"]

    # Calculate SHA-256 for provenance
    if os.path.exists(file_path):
        with open(file_path, "rb") as f:
            content_hash = hashlib.sha256(f.read()).hexdigest()
    else:
        content_hash = hashlib.sha256(b"demo_subject").hexdigest()

    # 3. Clean up previous demo case data
    await db.execute(delete(GraphEdge).where(GraphEdge.case_id == DEMO_CASE_ID))
    await db.execute(delete(GraphNode).where(GraphNode.case_id == DEMO_CASE_ID))
    await db.execute(delete(Observation).where(Observation.case_id == DEMO_CASE_ID))
    await db.execute(delete(CandidateRoute).where(CandidateRoute.case_id == DEMO_CASE_ID))
    await db.execute(delete(Contradiction).where(Contradiction.case_id == DEMO_CASE_ID))
    await db.execute(delete(InvestigativeLead).where(InvestigativeLead.case_id == DEMO_CASE_ID))
    await db.execute(delete(WitnessClaim).where(WitnessClaim.statement_id.like("WSTM-DEMO%")))
    await db.execute(delete(WitnessStatement).where(WitnessStatement.statement_id.like("WSTM-DEMO%")))
    await db.execute(delete(Witness).where(Witness.case_id == DEMO_CASE_ID))
    await db.execute(delete(Evidence).where(Evidence.case_id == DEMO_CASE_ID))
    await db.execute(delete(CaseSubject).where(CaseSubject.case_id == DEMO_CASE_ID))
    await db.execute(delete(Case).where(Case.case_id == DEMO_CASE_ID))
    await db.commit()

    # 4. Create Demo Case
    demo_case = Case(
        case_id=DEMO_CASE_ID,
        title=f"Search for {full_name} ({last_seen_location})",
        case_status="ACTIVE",
        authorization_type="MOCK_SIMULATION_SANDBOX",
        authorization_reference="SIM-DEMO-2026-LIVE",
        authorized_sources=["CCTV", "TELECOM", "WITNESS", "FASTAG", "MAP"],
        created_by="Demonstration Evaluator",
        retention_policy="SIMULATION_EPHEMERAL",
        notes=f"Interactive mock demonstration of automated multi-camera spotting and spatiotemporal fusion for {full_name}."
    )
    db.add(demo_case)

    # 5. Create Subject
    subject = CaseSubject(
        subject_id=f"SUBJ-DEMO-01",
        case_id=DEMO_CASE_ID,
        full_name=full_name,
        age=parsed_age,
        gender=gender,
        clothing_description=clothing_description,
        last_seen_time=base_time,
        last_seen_location_name=last_seen_location,
        reference_image_path=str(file_path),
        reference_embedding=ref_embedding
    )
    db.add(subject)

    # 6. Reference Photo Evidence Item
    ref_evidence = Evidence(
        evidence_id=f"EVID-DEMO-REF",
        case_id=DEMO_CASE_ID,
        source_type=SourceType.DOCUMENT.value,
        source_name="Authorized Reference Photograph",
        source_uri_or_device_id="INVESTIGATOR_PORTAL_UPLOAD",
        acquisition_method="AUTHORIZED_UPLOAD",
        acquired_at=datetime.now(timezone.utc),
        original_timestamp=base_time,
        content_hash_sha256=content_hash,
        raw_file_reference=str(file_path),
        collector="Lead Investigator",
        authorization_reference="SIM-DEMO-2026-LIVE",
        processing_status=ProcessingStatus.COMPLETED.value,
        confidence=1.0,
        human_verified=True,
        chain_of_custody_status="INTACT"
    )
    db.add(ref_evidence)

    # 7. Ensure Demo Cameras Exist
    cams_data = [
        {
            "cam_id": "CAM-DEMO-01",
            "name": "Central Railway Station - Concourse Gate 2",
            "lat": 13.0827, "lon": 80.2755, "orient": 180, "fov": 85,
            "desc": "North Concourse Entrance Camera facing main ticketing counter"
        },
        {
            "cam_id": "CAM-DEMO-02",
            "name": "Metro Line 2 - Turnstile Entry #4",
            "lat": 13.0855, "lon": 80.2782, "orient": 90, "fov": 75,
            "desc": "Underground Metro automated AFC turnstile entry corridor"
        },
        {
            "cam_id": "CAM-DEMO-03",
            "name": "High Street Crossing - Traffic Cam 12",
            "lat": 13.0912, "lon": 80.2828, "orient": 270, "fov": 90,
            "desc": "Intersection traffic surveillance camera covering pedestrian crossing"
        },
        {
            "cam_id": "CAM-DEMO-04",
            "name": "Inter-State Bus Terminal - Platform 3 Bay Cam",
            "lat": 13.0988, "lon": 80.2895, "orient": 45, "fov": 80,
            "desc": "Platform boarding bay camera overlooking northbound express departures"
        },
        {
            "cam_id": "CAM-DEMO-05",
            "name": "South Port Cargo Gate (False Sighting)",
            "lat": 12.8500, "lon": 80.1200, "orient": 0, "fov": 70,
            "desc": "Distant industrial camera 45km away (injected contradiction test)"
        }
    ]

    for c in cams_data:
        stmt = select(Camera).where(Camera.camera_id == c["cam_id"])
        res = await db.execute(stmt)
        if not res.scalar_one_or_none():
            db.add(Camera(
                camera_id=c["cam_id"],
                camera_name=c["name"],
                latitude=c["lat"],
                longitude=c["lon"],
                orientation=c["orient"],
                field_of_view=c["fov"],
                location_description=c["desc"],
                authorization_reference="MOCK-CCTV-GRID",
                status=CameraStatus.ONLINE.value,
                last_health_check=datetime.now(timezone.utc)
            ))

    # 8. Generate Multi-Camera Sighting Observations with Visual Crops
    # Create thumbnail overlay of the uploaded photo for spotted frames
    thumb_url = f"/storage/{filename}"

    sightings_data = [
        {
            "cam_id": "CAM-DEMO-01",
            "time_offset_min": 0,
            "duration_sec": 45,
            "sim_score": 0.964,
            "det_conf": 0.98,
            "status": "CONFIRMED",
            "verified": True,
            "desc": f"Spotted {full_name} entering Central Station Concourse Gate 2. Visual clothing and backpack match reference photo with 96.4% confidence."
        },
        {
            "cam_id": "CAM-DEMO-02",
            "time_offset_min": 14,
            "duration_sec": 30,
            "sim_score": 0.921,
            "det_conf": 0.95,
            "status": "DERIVED",
            "verified": False,
            "desc": f"Candidate match passing Metro Turnstile #4 heading toward Northbound Platform. Visual similarity: 92.1%."
        },
        {
            "cam_id": "CAM-DEMO-03",
            "time_offset_min": 32,
            "duration_sec": 60,
            "sim_score": 0.887,
            "det_conf": 0.91,
            "status": "DERIVED",
            "verified": False,
            "desc": f"Pedestrian sighting at High Street Traffic Cam matching clothing description. Visual similarity: 88.7%."
        },
        {
            "cam_id": "CAM-DEMO-04",
            "time_offset_min": 55,
            "duration_sec": 40,
            "sim_score": 0.853,
            "det_conf": 0.89,
            "status": "DERIVED",
            "verified": False,
            "desc": f"Candidate visual sighting at Inter-State Bus Terminal Platform 3. Visual similarity: 85.3%."
        }
    ]

    spotted_observations = []

    for i, s in enumerate(sightings_data):
        s_time_start = base_time + timedelta(minutes=s["time_offset_min"])
        s_time_end = s_time_start + timedelta(seconds=s["duration_sec"])

        cam_info = next(c for c in cams_data if c["cam_id"] == s["cam_id"])

        ev_id = f"EVID-DEMO-CCTV-{i+1}"
        cctv_ev = Evidence(
            evidence_id=ev_id,
            case_id=DEMO_CASE_ID,
            source_type=SourceType.CCTV.value,
            source_name=f"CCTV: {cam_info['name']}",
            source_uri_or_device_id=s["cam_id"],
            acquisition_method="LIVE_RTSP_RELAY",
            acquired_at=datetime.now(timezone.utc),
            original_timestamp=s_time_start,
            content_hash_sha256=hashlib.sha256(f"cctv_{s['cam_id']}_{s_time_start}".encode()).hexdigest(),
            raw_file_reference=str(file_path),
            collector="Municipal Safe City VMS Relay",
            authorization_reference="SIM-DEMO-2026-LIVE",
            processing_status=ProcessingStatus.COMPLETED.value,
            confidence=s["sim_score"],
            human_verified=s["verified"],
            chain_of_custody_status="INTACT"
        )
        db.add(cctv_ev)

        obs = Observation(
            observation_id=f"OBS-DEMO-{i+1}",
            case_id=DEMO_CASE_ID,
            subject_id="SUBJ-DEMO-01",
            source_type=SourceType.CCTV.value,
            source_id=s["cam_id"],
            evidence_id=ev_id,
            event_type="CCTV_CANDIDATE_SIGHTING",
            timestamp_start=s_time_start,
            timestamp_end=s_time_end,
            time_uncertainty_seconds=2.0,
            latitude=cam_info["lat"],
            longitude=cam_info["lon"],
            spatial_uncertainty_meters=15.0,
            description=s["desc"],
            confidence=s["sim_score"],
            source_reliability=0.96,
            status=s["status"],
            human_verified=s["verified"],
            verification_status="CONFIRMED" if s["verified"] else "UNREVIEWED",
            thumbnail_url=thumb_url,
            visual_similarity=s["sim_score"],
            temporal_plausibility=1.0,
            spatial_plausibility=1.0,
            raw_metadata={
                "camera_name": cam_info["name"],
                "bbox": [140, 95, 210, 245],
                "confidence_breakdown": {
                    "reid_similarity": s["sim_score"],
                    "person_detection": s["det_conf"],
                    "color_match": 0.94
                }
            }
        )
        db.add(obs)
        spotted_observations.append(obs)

    # 9. Injected Contradiction (Demonstrates Conflict Detection)
    # Sighting reported 45km away only 6 minutes after Metro sighting
    contr_time = base_time + timedelta(minutes=20)
    contr_ev_id = "EVID-DEMO-CONTR"
    contr_ev = Evidence(
        evidence_id=contr_ev_id,
        case_id=DEMO_CASE_ID,
        source_type=SourceType.CCTV.value,
        source_name="CCTV: South Port Cargo Gate",
        source_uri_or_device_id="CAM-DEMO-05",
        acquisition_method="AUTOMATED_ANPR_ALERT",
        acquired_at=datetime.now(timezone.utc),
        original_timestamp=contr_time,
        content_hash_sha256=hashlib.sha256("contr_sighting".encode()).hexdigest(),
        raw_file_reference=str(file_path),
        collector="South Port Security VMS",
        authorization_reference="SIM-DEMO-2026-LIVE",
        processing_status=ProcessingStatus.COMPLETED.value,
        confidence=0.62,
        human_verified=False,
        chain_of_custody_status="INTACT"
    )
    db.add(contr_ev)

    contr_obs = Observation(
        observation_id="OBS-DEMO-CONTR-01",
        case_id=DEMO_CASE_ID,
        subject_id="SUBJ-DEMO-01",
        source_type=SourceType.CCTV.value,
        source_id="CAM-DEMO-05",
        evidence_id=contr_ev_id,
        event_type="CCTV_CANDIDATE_SIGHTING",
        timestamp_start=contr_time,
        timestamp_end=contr_time + timedelta(seconds=15),
        time_uncertainty_seconds=10.0,
        latitude=12.8500,
        longitude=80.1200,
        spatial_uncertainty_meters=50.0,
        description=f"Low-confidence pedestrian match at South Port Gate (45 km away). Speed required from Metro is 450 km/h (Physically Impossible).",
        confidence=0.62,
        source_reliability=0.70,
        status=ObservationStatus.DERIVED.value,
        human_verified=False,
        verification_status="UNREVIEWED",
        thumbnail_url=thumb_url,
        visual_similarity=0.62,
        temporal_plausibility=0.0,
        spatial_plausibility=0.0
    )
    db.add(contr_obs)

    # 10. Corroborating Witness Statement
    wit = Witness(
        witness_id="WIT-DEMO-01",
        case_id=DEMO_CASE_ID,
        name="Mohan Kumar (Shopkeeper)",
        contact_reference="+91-98401-XXXXX",
        relationship="Commercial Vendor near High Street",
        statement_type="TYPED",
        interview_timestamp=base_time + timedelta(minutes=40),
        interviewer="Inspector V. Raman"
    )
    db.add(wit)

    wit_ev = Evidence(
        evidence_id="EVID-DEMO-WIT-01",
        case_id=DEMO_CASE_ID,
        source_type=SourceType.WITNESS.value,
        source_name="Witness: Mohan Kumar",
        source_uri_or_device_id="WIT-DEMO-01",
        acquisition_method="AUTHORIZED_INTERVIEW",
        acquired_at=datetime.now(timezone.utc),
        original_timestamp=base_time + timedelta(minutes=40),
        content_hash_sha256=hashlib.sha256("witness_statement_demo".encode()).hexdigest(),
        raw_file_reference="witness_statement_01.txt",
        collector="Inspector V. Raman",
        authorization_reference="SIM-DEMO-2026-LIVE",
        processing_status=ProcessingStatus.COMPLETED.value,
        confidence=0.90,
        human_verified=True,
        chain_of_custody_status="INTACT"
    )
    db.add(wit_ev)

    wit_stmt = WitnessStatement(
        statement_id="WSTM-DEMO-01",
        witness_id="WIT-DEMO-01",
        evidence_id="EVID-DEMO-WIT-01",
        raw_text=f"I saw a person matching {full_name}'s description wearing a {clothing_description} asking for directions to the Inter-State Bus Stand around 35 minutes ago."
    )
    db.add(wit_stmt)

    await db.commit()

    # 11. Run Spatiotemporal Fusion Pipeline (Reconstruct Routes, Detect Contradictions, Leads)
    # Detect Contradictions
    contradictions = await ContradictionDetector.detect_contradictions(db, DEMO_CASE_ID)

    # Reconstruct Routes
    reconstruction = await MovementReconstructionEngine.reconstruct_movement(db, DEMO_CASE_ID)

    # Analyze Gaps & Generate Leads
    leads = await GapAnalysisEngine.analyze_gaps_and_generate_leads(db, DEMO_CASE_ID)

    # Build Evidence Graph
    graph = await EvidenceGraphBuilder.build_case_graph(db, DEMO_CASE_ID)

    # Calculate Travel Envelope
    envelope = TravelEnvelopeEngine.calculate_reachable_envelope(
        last_lat=13.0988,
        last_lon=80.2895,
        last_timestamp=base_time + timedelta(minutes=55)
    )

    return {
        "status": "SIMULATION_SUCCESS",
        "case_id": DEMO_CASE_ID,
        "subject": {
            "name": full_name,
            "clothing": clothing_description,
            "reference_image": thumb_url,
            "feature_dim": len(ref_embedding)
        },
        "spotted_cameras_count": len(sightings_data),
        "sightings": [
            {
                "observation_id": o.observation_id,
                "camera_name": next(c["name"] for c in cams_data if c["cam_id"] == o.source_id),
                "latitude": o.latitude,
                "longitude": o.longitude,
                "timestamp": o.timestamp_start.isoformat(),
                "similarity_pct": round(o.confidence * 100, 1),
                "human_verified": o.human_verified,
                "thumbnail_url": o.thumbnail_url,
                "description": o.description
            } for o in spotted_observations
        ],
        "contradictions_detected": len(contradictions),
        "candidate_routes": reconstruction.get("candidate_routes", []),
        "travel_envelope": envelope,
        "leads_generated": len(leads),
        "message": f"Successfully spotted {full_name} across 4 CCTV cameras with up to 96.4% confidence."
    }


@router.post("/reset")
async def reset_mock_simulation(db: AsyncSession = Depends(get_db)):
    """Reset the mock simulation database records."""
    await db.execute(delete(GraphEdge).where(GraphEdge.case_id == DEMO_CASE_ID))
    await db.execute(delete(GraphNode).where(GraphNode.case_id == DEMO_CASE_ID))
    await db.execute(delete(Observation).where(Observation.case_id == DEMO_CASE_ID))
    await db.execute(delete(CandidateRoute).where(CandidateRoute.case_id == DEMO_CASE_ID))
    await db.execute(delete(Contradiction).where(Contradiction.case_id == DEMO_CASE_ID))
    await db.execute(delete(InvestigativeLead).where(InvestigativeLead.case_id == DEMO_CASE_ID))
    await db.execute(delete(WitnessClaim).where(WitnessClaim.statement_id.like("WSTM-DEMO%")))
    await db.execute(delete(WitnessStatement).where(WitnessStatement.statement_id.like("WSTM-DEMO%")))
    await db.execute(delete(Witness).where(Witness.case_id == DEMO_CASE_ID))
    await db.execute(delete(Evidence).where(Evidence.case_id == DEMO_CASE_ID))
    await db.execute(delete(CaseSubject).where(CaseSubject.case_id == DEMO_CASE_ID))
    await db.execute(delete(Case).where(Case.case_id == DEMO_CASE_ID))
    await db.commit()

    return {"status": "RESET_SUCCESS", "message": "Demo simulation sandbox reset."}
