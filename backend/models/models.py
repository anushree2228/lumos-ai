"""SQLAlchemy relational and spatiotemporal schema models."""
import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Float, Boolean, DateTime, Text, ForeignKey, JSON
)
from sqlalchemy.orm import relationship
from backend.core.database import Base
from backend.core.constants import (
    ObservationStatus, SourceType, CameraStatus, VerificationStatus,
    RoleEnum, ContradictionSeverity, LeadPriority, ProcessingStatus, ChainOfCustodyAction
)


def generate_uuid(prefix: str = "") -> str:
    val = str(uuid.uuid4())[:8]
    return f"{prefix}-{val}" if prefix else str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    user_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("USR"))
    username = Column(String(64), unique=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(128), nullable=False)
    role = Column(String(32), default=RoleEnum.INVESTIGATOR.value, nullable=False)
    badge_number = Column(String(64), nullable=True)
    agency = Column(String(128), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class Case(Base):
    __tablename__ = "cases"

    case_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("CASE"))
    title = Column(String(255), nullable=False)
    case_status = Column(String(32), default="ACTIVE", nullable=False)  # ACTIVE, RESOLVED, CLOSED
    authorization_type = Column(String(64), nullable=False)  # COURT_ORDER, INVESTIGATOR_WARRANT, CONSENT_FORM
    authorization_reference = Column(String(128), nullable=False)
    authorized_sources = Column(JSON, default=list)  # ["CCTV", "GPS", "WITNESS", "PUBLIC_RSS"]
    created_by = Column(String(64), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    retention_policy = Column(String(128), default="90_DAYS_LEGAL_HOLD")
    notes = Column(Text, nullable=True)
    last_reconstruction_at = Column(DateTime, nullable=True)

    # Relationships
    subjects = relationship("CaseSubject", back_populates="case", cascade="all, delete-orphan")
    evidence_items = relationship("Evidence", back_populates="case", cascade="all, delete-orphan")
    observations = relationship("Observation", back_populates="case", cascade="all, delete-orphan")


class CaseSubject(Base):
    __tablename__ = "case_subjects"

    subject_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("SUBJ"))
    case_id = Column(String(64), ForeignKey("cases.case_id"), nullable=False)
    full_name = Column(String(128), nullable=False)
    age = Column(Integer, nullable=True)
    gender = Column(String(32), nullable=True)
    height_cm = Column(Float, nullable=True)
    clothing_description = Column(Text, nullable=True)
    identifying_features = Column(Text, nullable=True)
    last_seen_time = Column(DateTime, nullable=True)
    last_seen_location_name = Column(String(255), nullable=True)
    reference_image_path = Column(String(255), nullable=True)
    reference_embedding = Column(JSON, nullable=True)  # Vector embedding for visual matching

    case = relationship("Case", back_populates="subjects")


class Evidence(Base):
    __tablename__ = "evidence"

    evidence_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("EVID"))
    case_id = Column(String(64), ForeignKey("cases.case_id"), nullable=False)
    source_type = Column(String(32), nullable=False)  # CCTV, GPS, WITNESS, SOCIAL, DOCUMENT, etc.
    source_name = Column(String(128), nullable=False)
    source_uri_or_device_id = Column(String(255), nullable=False)
    acquisition_method = Column(String(128), nullable=False)
    acquired_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    original_timestamp = Column(DateTime, nullable=False)
    timestamp_timezone = Column(String(32), default="UTC", nullable=False)
    content_hash_sha256 = Column(String(64), nullable=False)
    raw_file_reference = Column(String(255), nullable=False)
    collector = Column(String(128), nullable=False)
    authorization_reference = Column(String(128), nullable=False)
    processing_status = Column(String(32), default=ProcessingStatus.PENDING.value, nullable=False)
    derived_from = Column(String(64), nullable=True)
    model_used = Column(String(64), nullable=True)
    model_version = Column(String(32), nullable=True)
    confidence = Column(Float, nullable=True)
    human_verified = Column(Boolean, default=False, nullable=False)
    chain_of_custody_status = Column(String(32), default="INTACT", nullable=False)
    extra_metadata = Column(JSON, default=dict)

    case = relationship("Case", back_populates="evidence_items")
    observations = relationship("Observation", back_populates="evidence", cascade="all, delete-orphan")


class Camera(Base):
    __tablename__ = "cameras"

    camera_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("CAM"))
    camera_name = Column(String(128), nullable=False)
    rtsp_uri = Column(String(255), nullable=True)
    onvif_uri = Column(String(255), nullable=True)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    orientation = Column(Float, default=0.0)  # Azimuth in degrees 0-360
    field_of_view = Column(Float, default=70.0)  # FOV cone in degrees
    timezone = Column(String(32), default="UTC")
    location_description = Column(String(255), nullable=True)
    authorization_reference = Column(String(128), nullable=False)
    enabled = Column(Boolean, default=True)
    status = Column(String(32), default=CameraStatus.ONLINE.value)
    last_health_check = Column(DateTime, nullable=True)
    fps = Column(Float, default=25.0)
    resolution = Column(String(32), default="1920x1080")


class CameraHealthLog(Base):
    __tablename__ = "camera_health_logs"

    log_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("CHL"))
    camera_id = Column(String(64), ForeignKey("cameras.camera_id"), nullable=False)
    status = Column(String(32), nullable=False)
    error_message = Column(Text, nullable=True)
    checked_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class VideoFrame(Base):
    __tablename__ = "video_frames"

    frame_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("FRM"))
    evidence_id = Column(String(64), ForeignKey("evidence.evidence_id"), nullable=False)
    camera_id = Column(String(64), nullable=True)
    frame_number = Column(Integer, nullable=False)
    timestamp = Column(DateTime, nullable=False)
    file_path = Column(String(255), nullable=False)
    detections_count = Column(Integer, default=0)


class PersonTrack(Base):
    __tablename__ = "person_tracks"

    track_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("TRK"))
    evidence_id = Column(String(64), ForeignKey("evidence.evidence_id"), nullable=False)
    camera_id = Column(String(64), nullable=True)
    internal_track_id = Column(Integer, nullable=False)
    start_timestamp = Column(DateTime, nullable=False)
    end_timestamp = Column(DateTime, nullable=False)
    start_frame = Column(Integer, nullable=False)
    end_frame = Column(Integer, nullable=False)
    visual_embedding = Column(JSON, nullable=True)
    clothing_features = Column(JSON, nullable=True)
    average_confidence = Column(Float, default=0.0)
    bounding_box_history = Column(JSON, default=list)


class GpsPoint(Base):
    __tablename__ = "gps_points"

    point_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("GPSP"))
    evidence_id = Column(String(64), ForeignKey("evidence.evidence_id"), nullable=False)
    case_id = Column(String(64), nullable=False)
    timestamp = Column(DateTime, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    altitude = Column(Float, nullable=True)
    accuracy = Column(Float, nullable=True)  # in meters
    speed = Column(Float, nullable=True)     # in m/s
    heading = Column(Float, nullable=True)   # in degrees
    source_device_id = Column(String(64), nullable=True)


class GpsTimeline(Base):
    __tablename__ = "gps_timelines"

    timeline_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("GPST"))
    evidence_id = Column(String(64), ForeignKey("evidence.evidence_id"), nullable=False)
    case_id = Column(String(64), nullable=False)
    start_time = Column(DateTime, nullable=False)
    end_time = Column(DateTime, nullable=False)
    point_count = Column(Integer, default=0)
    stops_count = Column(Integer, default=0)
    gaps_count = Column(Integer, default=0)
    summary = Column(JSON, default=dict)


class Witness(Base):
    __tablename__ = "witnesses"

    witness_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("WIT"))
    case_id = Column(String(64), ForeignKey("cases.case_id"), nullable=False)
    name = Column(String(128), nullable=False)
    contact_reference = Column(String(128), nullable=True)
    relationship = Column(String(64), nullable=True)
    statement_type = Column(String(32), default="TYPED")  # AUDIO, TYPED, INTERVIEW_TRANSCRIPT
    interview_timestamp = Column(DateTime, nullable=False)
    interviewer = Column(String(128), nullable=False)


class WitnessStatement(Base):
    __tablename__ = "witness_statements"

    statement_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("WSTM"))
    witness_id = Column(String(64), ForeignKey("witnesses.witness_id"), nullable=False)
    evidence_id = Column(String(64), ForeignKey("evidence.evidence_id"), nullable=False)
    raw_text = Column(Text, nullable=False)
    audio_file_reference = Column(String(255), nullable=True)
    transcript_json = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class WitnessClaim(Base):
    __tablename__ = "witness_claims"

    claim_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("WCLM"))
    statement_id = Column(String(64), ForeignKey("witness_statements.statement_id"), nullable=False)
    person_description = Column(String(255), nullable=True)
    location = Column(String(255), nullable=True)
    observed_time = Column(String(128), nullable=True)
    time_precision = Column(String(32), default="APPROXIMATE")  # EXACT, APPROXIMATE, LOW
    direction = Column(String(64), nullable=True)
    vehicle = Column(String(128), nullable=True)
    clothing = Column(String(255), nullable=True)
    companions = Column(String(255), nullable=True)
    activity = Column(String(255), nullable=True)
    statement_span = Column(Text, nullable=False)  # Exact quote span from source
    witness_certainty = Column(String(32), default="MEDIUM")  # HIGH, MEDIUM, LOW
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)


class SocialPost(Base):
    __tablename__ = "social_posts"

    post_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("SOC"))
    evidence_id = Column(String(64), ForeignKey("evidence.evidence_id"), nullable=False)
    case_id = Column(String(64), nullable=False)
    platform = Column(String(64), nullable=False)  # MASTODON, RSS_NEWS, AGENCY_NOTICE
    external_post_id = Column(String(128), nullable=True)
    author_reference = Column(String(128), nullable=True)
    created_at = Column(DateTime, nullable=False)
    content = Column(Text, nullable=False)
    media_urls = Column(JSON, default=list)
    public_url_reference = Column(String(255), nullable=True)
    retrieved_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    mentioned_place = Column(String(128), nullable=True)
    location_precision = Column(String(32), default="NONE")  # CITY, REGION, EXACT, NONE
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    source_hash = Column(String(64), nullable=False)


class Observation(Base):
    __tablename__ = "observations"

    observation_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("OBS"))
    case_id = Column(String(64), ForeignKey("cases.case_id"), nullable=False)
    subject_id = Column(String(64), nullable=True)
    source_type = Column(String(32), nullable=False)  # CCTV, GPS, WITNESS, SOCIAL, DOCUMENT
    source_id = Column(String(64), nullable=False)    # Camera ID, Witness ID, GPS ID, etc.
    evidence_id = Column(String(64), ForeignKey("evidence.evidence_id"), nullable=False)
    event_type = Column(String(64), default="SIGHTING")  # SIGHTING, MOVEMENT, STOP, LAST_CONFIRMED
    timestamp_start = Column(DateTime, nullable=False)
    timestamp_end = Column(DateTime, nullable=False)
    time_uncertainty_seconds = Column(Float, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    spatial_uncertainty_meters = Column(Float, nullable=True)
    description = Column(Text, nullable=False)
    confidence = Column(Float, nullable=True)          # Model confidence (0.0 - 1.0)
    source_reliability = Column(Float, nullable=True)  # Separate source reliability (0.0 - 1.0)
    status = Column(String(32), default=ObservationStatus.CONFIRMED.value, nullable=False)  # CONFIRMED, DERIVED, INFERRED
    human_verified = Column(Boolean, default=False, nullable=False)
    verification_status = Column(String(32), default=VerificationStatus.UNREVIEWED.value)
    verification_notes = Column(Text, nullable=True)
    thumbnail_url = Column(String(255), nullable=True)
    visual_similarity = Column(Float, nullable=True)
    temporal_plausibility = Column(Float, nullable=True)
    spatial_plausibility = Column(Float, nullable=True)
    raw_metadata = Column(JSON, default=dict)

    case = relationship("Case", back_populates="observations")
    evidence = relationship("Evidence", back_populates="observations")


class GraphNode(Base):
    __tablename__ = "graph_nodes"

    node_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("GN"))
    case_id = Column(String(64), nullable=False)
    node_type = Column(String(32), nullable=False)  # PERSON, OBSERVATION, LOCATION, CAMERA, WITNESS, DEVICE, VEHICLE
    label = Column(String(128), nullable=False)
    entity_id = Column(String(64), nullable=False)
    properties_json = Column(JSON, default=dict)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class GraphEdge(Base):
    __tablename__ = "graph_edges"

    edge_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("GE"))
    case_id = Column(String(64), nullable=False)
    source_node_id = Column(String(64), nullable=False)
    target_node_id = Column(String(64), nullable=False)
    relation_type = Column(String(64), nullable=False)  # OBSERVED_AT, SEEN_BY, CAPTURED_BY, CORROBORATES, CONTRADICTS, DERIVED_FROM, TRAVEL_POSSIBLE
    confidence = Column(Float, default=1.0)
    reason = Column(Text, nullable=False)
    created_by = Column(String(64), default="SYSTEM")
    algorithm = Column(String(64), default="SPATIOTEMPORAL_FUSION")
    evidence_references = Column(JSON, default=list)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class CandidateRoute(Base):
    __tablename__ = "candidate_routes"

    route_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("RTE"))
    case_id = Column(String(64), ForeignKey("cases.case_id"), nullable=False)
    route_label = Column(String(64), nullable=False)  # Route A, Route B, Route C
    probability = Column(Float, nullable=False)      # P(route | evidence)
    distance_meters = Column(Float, nullable=False)
    estimated_duration_seconds = Column(Float, nullable=False)
    start_time = Column(DateTime, nullable=False)
    end_time = Column(DateTime, nullable=False)
    coordinates_json = Column(JSON, default=list)    # [[lat, lon], ...]
    supporting_evidence_ids = Column(JSON, default=list)
    contradicting_evidence_ids = Column(JSON, default=list)
    unexplained_gaps_json = Column(JSON, default=list)
    status = Column(String(32), default=ObservationStatus.INFERRED.value)
    algorithm_details = Column(JSON, default=dict)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class Contradiction(Base):
    __tablename__ = "contradictions"

    contradiction_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("CONTR"))
    case_id = Column(String(64), ForeignKey("cases.case_id"), nullable=False)
    observation_a_id = Column(String(64), nullable=False)
    observation_b_id = Column(String(64), nullable=False)
    severity = Column(String(32), default=ContradictionSeverity.HIGH.value)
    reason = Column(Text, nullable=False)
    distance_meters = Column(Float, nullable=False)
    time_diff_seconds = Column(Float, nullable=False)
    required_speed_kmh = Column(Float, nullable=False)
    detected_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    status = Column(String(32), default="ACTIVE")  # ACTIVE, DISMISSED, RESOLVED


class InvestigativeLead(Base):
    __tablename__ = "investigative_leads"

    lead_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("LEAD"))
    case_id = Column(String(64), ForeignKey("cases.case_id"), nullable=False)
    priority = Column(String(32), default=LeadPriority.HIGH.value)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    target_camera_id = Column(String(64), nullable=True)
    target_time_start = Column(DateTime, nullable=True)
    target_time_end = Column(DateTime, nullable=True)
    rationale = Column(Text, nullable=False)
    information_value_score = Column(Float, default=0.85)
    route_discrimination_details = Column(JSON, default=dict)
    status = Column(String(32), default="PENDING_REVIEW")  # PENDING_REVIEW, REVIEWED, DISMISSED
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class AuditLog(Base):
    __tablename__ = "audit_logs"

    audit_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("AUD"))
    case_id = Column(String(64), nullable=True)
    user_id = Column(String(64), nullable=False)
    action = Column(String(64), nullable=False)
    evidence_id = Column(String(64), nullable=True)
    previous_hash = Column(String(64), nullable=True)
    new_hash = Column(String(64), nullable=True)
    reason = Column(Text, nullable=False)
    ip_address = Column(String(64), nullable=True)
    device_metadata = Column(JSON, default=dict)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


class ModelRun(Base):
    __tablename__ = "model_runs"

    run_id = Column(String(64), primary_key=True, default=lambda: generate_uuid("RUN"))
    evidence_id = Column(String(64), nullable=False)
    model_name = Column(String(64), nullable=False)
    model_version = Column(String(32), nullable=False)
    weights_hash = Column(String(64), nullable=False)
    configuration = Column(JSON, default=dict)
    threshold = Column(Float, nullable=True)
    hardware = Column(String(64), default="CPU")
    processing_duration_seconds = Column(Float, nullable=True)
    status = Column(String(32), default="COMPLETED")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
