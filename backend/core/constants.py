"""Core constants and enumerations for Missing Person Investigation Agent."""
from enum import Enum


class ObservationStatus(str, Enum):
    CONFIRMED = "CONFIRMED"  # Directly supported by authenticated source evidence
    DERIVED = "DERIVED"      # Generated algorithmically from confirmed evidence (e.g. tracking, Re-ID)
    INFERRED = "INFERRED"    # Hypotheses generated from several observations (e.g. candidate routes)


class SourceType(str, Enum):
    CCTV = "CCTV"
    GPS = "GPS"
    WITNESS = "WITNESS"
    SOCIAL = "SOCIAL"
    NEWS = "NEWS"
    DOCUMENT = "DOCUMENT"
    TELECOM = "TELECOM"
    IMAGE = "IMAGE"
    AUDIO = "AUDIO"
    VIDEO = "VIDEO"


class CameraStatus(str, Enum):
    ONLINE = "ONLINE"
    OFFLINE = "OFFLINE"
    AUTH_ERROR = "AUTH_ERROR"
    STREAM_ERROR = "STREAM_ERROR"
    UNKNOWN = "UNKNOWN"


class VerificationStatus(str, Enum):
    UNREVIEWED = "UNREVIEWED"
    CONFIRMED = "CONFIRMED"
    REJECTED = "REJECTED"
    UNCERTAIN = "UNCERTAIN"


class RoleEnum(str, Enum):
    ADMINISTRATOR = "Administrator"
    INVESTIGATOR = "Investigator"
    ANALYST = "Analyst"
    REVIEWER = "Reviewer"
    READ_ONLY = "ReadOnly"


class ContradictionSeverity(str, Enum):
    HIGH = "HIGH"        # Physically impossible (e.g. 100+ km/h walking speed)
    MEDIUM = "MEDIUM"    # Highly improbable without vehicle transition
    LOW = "LOW"          # Minor time/location discrepancy


class LeadPriority(str, Enum):
    CRITICAL = "CRITICAL"
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"


class ProcessingStatus(str, Enum):
    PENDING = "PENDING"
    PROCESSING = "PROCESSING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    REJECTED = "REJECTED"


class ChainOfCustodyAction(str, Enum):
    INGEST = "INGEST"
    VERIFY = "VERIFY"
    REJECT = "REJECT"
    UPDATE = "UPDATE"
    EXPORT = "EXPORT"
    DELETE = "DELETE"
