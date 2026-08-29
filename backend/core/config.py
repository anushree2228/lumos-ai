"""Application configuration and environment settings."""
import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Missing Person Investigation Agent"
    VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"

    # Strict Real Data Policy Enforcement
    REAL_DATA_ONLY: bool = True
    ALLOW_SYNTHETIC_DATA: bool = False
    ALLOW_DEMO_SEEDING: bool = False

    # Security & Auth
    JWT_SECRET: str = "mpia-investigation-secure-key-2026-auth-jwt-secret"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # Database
    DATABASE_URL: str = "sqlite+aiosqlite:///./investigation.db"
    SYNC_DATABASE_URL: str = "sqlite:///./investigation.db"
    REDIS_URL: str = "redis://localhost:6379/0"

    # Storage Paths
    BASE_DIR: Path = Path(__file__).resolve().parent.parent
    STORAGE_DIR: Path = BASE_DIR / "storage"
    EVIDENCE_DIR: Path = STORAGE_DIR / "evidence"
    THUMBNAIL_DIR: Path = STORAGE_DIR / "thumbnails"
    MODELS_DIR: Path = BASE_DIR / "models"
    EXPORTS_DIR: Path = STORAGE_DIR / "exports"

    # Privacy and Biometrics
    ENABLE_FACE_VERIFICATION: bool = False  # Disabled by default
    BLUR_BYSTANDERS: bool = True           # Default privacy protection
    BLUR_LICENSE_PLATES: bool = True

    # Retention & Limits
    DATA_RETENTION_DAYS: int = 90
    MAX_UPLOAD_SIZE_MB: int = 500

    # Public Feed Integrations
    MASTODON_INSTANCE: str = "https://mastodon.social"
    MASTODON_TOKEN: str = ""

    # Computer Vision Thresholds
    DETECTION_CONFIDENCE_THRESHOLD: float = 0.40
    REID_SIMILARITY_THRESHOLD: float = 0.65
    SPATIOTEMPORAL_TRANSITION_THRESHOLD: float = 0.50

    # Geocoding & Routing
    MAP_PROVIDER: str = "osm"
    OSRM_URL: str = "https://router.project-osrm.org"
    MAX_WALKING_SPEED_KMH: float = 6.0
    MAX_VEHICLE_SPEED_KMH: float = 120.0

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()

# Ensure required directories exist
for path in [settings.STORAGE_DIR, settings.EVIDENCE_DIR, settings.THUMBNAIL_DIR, settings.MODELS_DIR, settings.EXPORTS_DIR]:
    path.mkdir(parents=True, exist_ok=True)
