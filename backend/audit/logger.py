"""Audit logging and chain-of-custody tracking service."""
from datetime import datetime, timezone
from typing import Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from backend.models.models import AuditLog, generate_uuid


class AuditLogger:
    @staticmethod
    async def log_action(
        db: AsyncSession,
        action: str,
        user_id: str,
        reason: str,
        case_id: Optional[str] = None,
        evidence_id: Optional[str] = None,
        previous_hash: Optional[str] = None,
        new_hash: Optional[str] = None,
        ip_address: Optional[str] = "127.0.0.1",
        device_metadata: Optional[Dict[str, Any]] = None
    ) -> AuditLog:
        """
        Record an immutable entry in the audit trail.
        """
        log_entry = AuditLog(
            case_id=case_id,
            user_id=user_id,
            action=action,
            evidence_id=evidence_id,
            previous_hash=previous_hash,
            new_hash=new_hash,
            reason=reason,
            ip_address=ip_address,
            device_metadata=device_metadata or {},
            timestamp=datetime.now(timezone.utc)
        )
        db.add(log_entry)
        await db.commit()
        await db.refresh(log_entry)
        return log_entry
