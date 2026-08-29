"""Evidence ingestion and immutable storage service."""
import os
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Any, Optional, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from backend.core.config import settings
from backend.core.constants import SourceType, ProcessingStatus, ChainOfCustodyAction
from backend.core.provenance import calculate_sha256, validate_provenance_or_reject
from backend.models.models import Evidence, AuditLog, generate_uuid


class EvidenceService:
    @staticmethod
    async def ingest_evidence(
        db: AsyncSession,
        case_id: str,
        source_type: SourceType,
        source_name: str,
        source_uri_or_device_id: str,
        acquisition_method: str,
        original_timestamp: datetime,
        collector: str,
        authorization_reference: str,
        file_bytes: bytes,
        original_filename: str,
        timestamp_timezone: str = "UTC",
        extra_metadata: Optional[Dict[str, Any]] = None,
        user_id: str = "SYSTEM"
    ) -> Tuple[bool, str, Optional[Evidence]]:
        """
        Securely ingest real evidence into the immutable evidence store with cryptographic verification.
        """
        # Step 1: Calculate SHA-256
        content_hash = calculate_sha256(file_bytes)

        # Generate standard prefixed evidence ID
        prefix = f"EVID-{source_type.value}"
        evidence_id = generate_uuid(prefix)

        # Step 2: Determine safe filename and storage destination
        extension = Path(original_filename).suffix.lower() or ".bin"
        stored_filename = f"{evidence_id}_{content_hash[:12]}{extension}"
        stored_path = settings.EVIDENCE_DIR / stored_filename

        # Step 3: Check duplicate hash within the case
        stmt = select(Evidence).where(
            Evidence.case_id == case_id,
            Evidence.content_hash_sha256 == content_hash
        )
        result = await db.execute(stmt)
        existing = result.scalar_one_or_none()
        if existing:
            # Hash already exists in case - log audit and return existing record
            audit = AuditLog(
                case_id=case_id,
                user_id=user_id,
                action=ChainOfCustodyAction.INGEST.value,
                evidence_id=existing.evidence_id,
                previous_hash=content_hash,
                new_hash=content_hash,
                reason="Duplicate evidence upload detected; verified existing chain of custody"
            )
            db.add(audit)
            await db.commit()
            return True, "Duplicate evidence hash recognized and verified", existing

        # Step 4: Write immutable original file to disk
        try:
            with open(stored_path, "wb") as f:
                f.write(file_bytes)
        except Exception as e:
            return False, f"Failed to store raw evidence file: {str(e)}", None

        # Step 5: Construct provenance payload and validate
        provenance_data = {
            "evidence_id": evidence_id,
            "case_id": case_id,
            "source_type": source_type.value,
            "source_name": source_name,
            "source_uri_or_device_id": source_uri_or_device_id,
            "acquisition_method": acquisition_method,
            "acquired_at": datetime.now(timezone.utc),
            "original_timestamp": original_timestamp,
            "timestamp_timezone": timestamp_timezone,
            "content_hash_sha256": content_hash,
            "raw_file_reference": str(stored_path),
            "collector": collector,
            "authorization_reference": authorization_reference,
            "processing_status": ProcessingStatus.PENDING.value,
            "human_verified": False,
            "chain_of_custody_status": "INTACT"
        }

        is_valid, err_msg, prov_record = validate_provenance_or_reject(provenance_data, file_bytes)
        if not is_valid or not prov_record:
            # Clean up raw file on rejection
            if stored_path.exists():
                stored_path.unlink()
            return False, err_msg or "Evidence rejected due to invalid provenance", None

        # Step 6: Create Evidence database record
        evidence = Evidence(
            evidence_id=evidence_id,
            case_id=case_id,
            source_type=source_type.value,
            source_name=source_name,
            source_uri_or_device_id=source_uri_or_device_id,
            acquisition_method=acquisition_method,
            acquired_at=prov_record.acquired_at,
            original_timestamp=original_timestamp,
            timestamp_timezone=timestamp_timezone,
            content_hash_sha256=content_hash,
            raw_file_reference=str(stored_path),
            collector=collector,
            authorization_reference=authorization_reference,
            processing_status=ProcessingStatus.PENDING.value,
            human_verified=False,
            chain_of_custody_status="INTACT",
            extra_metadata=extra_metadata or {}
        )
        db.add(evidence)

        # Step 7: Record Chain of Custody Audit Log
        audit_entry = AuditLog(
            case_id=case_id,
            user_id=user_id,
            action=ChainOfCustodyAction.INGEST.value,
            evidence_id=evidence_id,
            previous_hash=None,
            new_hash=content_hash,
            reason=f"Ingested {source_type.value} evidence with authenticated provenance under authorization {authorization_reference}"
        )
        db.add(audit_entry)
        await db.commit()
        await db.refresh(evidence)

        return True, "Evidence successfully ingested with verified provenance", evidence
