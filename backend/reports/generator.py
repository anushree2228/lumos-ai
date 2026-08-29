"""Investigative case report generator with complete provenance and chain of custody."""
from datetime import datetime, timezone
from typing import Dict, Any, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from backend.models.models import (
    Case, CaseSubject, Evidence, Observation, CandidateRoute,
    Contradiction, InvestigativeLead, AuditLog, ModelRun
)


class CaseReportGenerator:
    @classmethod
    async def generate_case_report(cls, db: AsyncSession, case_id: str) -> Dict[str, Any]:
        """
        Generate structured case analysis report with full evidence grounding.
        """
        # Fetch Case
        c_stmt = select(Case).where(Case.case_id == case_id)
        c_res = await db.execute(c_stmt)
        case = c_res.scalar_one_or_none()
        if not case:
            raise ValueError(f"Case {case_id} not found")

        # Fetch Subjects
        s_stmt = select(CaseSubject).where(CaseSubject.case_id == case_id)
        s_res = await db.execute(s_stmt)
        subjects = list(s_res.scalars().all())

        # Fetch Evidence
        e_stmt = select(Evidence).where(Evidence.case_id == case_id).order_by(Evidence.acquired_at.asc())
        e_res = await db.execute(e_stmt)
        evidence_list = list(e_res.scalars().all())

        # Fetch Observations
        o_stmt = select(Observation).where(Observation.case_id == case_id).order_by(Observation.timestamp_start.asc())
        o_res = await db.execute(o_stmt)
        observations = list(o_res.scalars().all())

        # Fetch Routes
        r_stmt = select(CandidateRoute).where(CandidateRoute.case_id == case_id)
        r_res = await db.execute(r_stmt)
        routes = list(r_res.scalars().all())

        # Fetch Contradictions
        ct_stmt = select(Contradiction).where(Contradiction.case_id == case_id)
        ct_res = await db.execute(ct_stmt)
        contradictions = list(ct_res.scalars().all())

        # Fetch Leads
        l_stmt = select(InvestigativeLead).where(InvestigativeLead.case_id == case_id)
        l_res = await db.execute(l_stmt)
        leads = list(l_res.scalars().all())

        # Fetch Audit Logs
        a_stmt = select(AuditLog).where(AuditLog.case_id == case_id).order_by(AuditLog.timestamp.desc())
        a_res = await db.execute(a_stmt)
        audit_logs = list(a_res.scalars().all())

        # Last Confirmed Observation
        confirmed_obs = [o for o in observations if o.status == "CONFIRMED" or o.human_verified]
        last_confirmed = confirmed_obs[-1] if confirmed_obs else None

        report = {
            "report_metadata": {
                "generated_at": datetime.now(timezone.utc).isoformat(),
                "generator": "Missing Person Investigation Agent v1.0.0",
                "real_data_policy_enforced": True
            },
            "case_details": {
                "case_id": case.case_id,
                "title": case.title,
                "status": case.case_status,
                "authorization_type": case.authorization_type,
                "authorization_reference": case.authorization_reference,
                "created_by": case.created_by,
                "created_at": case.created_at.isoformat() if case.created_at else None,
                "retention_policy": case.retention_policy
            },
            "subjects": [
                {
                    "subject_id": s.subject_id,
                    "full_name": s.full_name,
                    "age": s.age,
                    "gender": s.gender,
                    "clothing_description": s.clothing_description,
                    "last_seen_time": s.last_seen_time.isoformat() if s.last_seen_time else None,
                    "last_seen_location": s.last_seen_location_name
                } for s in subjects
            ],
            "last_confirmed_observation": {
                "observation_id": last_confirmed.observation_id,
                "evidence_id": last_confirmed.evidence_id,
                "source_type": last_confirmed.source_type,
                "timestamp": last_confirmed.timestamp_start.isoformat(),
                "latitude": last_confirmed.latitude,
                "longitude": last_confirmed.longitude,
                "description": last_confirmed.description,
                "human_verified": last_confirmed.human_verified
            } if last_confirmed else None,
            "evidence_inventory": [
                {
                    "evidence_id": e.evidence_id,
                    "source_type": e.source_type,
                    "source_name": e.source_name,
                    "acquisition_method": e.acquisition_method,
                    "original_timestamp": e.original_timestamp.isoformat(),
                    "sha256": e.content_hash_sha256,
                    "collector": e.collector,
                    "authorization": e.authorization_reference,
                    "chain_of_custody": e.chain_of_custody_status
                } for e in evidence_list
            ],
            "timeline": [
                {
                    "observation_id": o.observation_id,
                    "status": o.status,
                    "source_type": o.source_type,
                    "timestamp_start": o.timestamp_start.isoformat(),
                    "timestamp_end": o.timestamp_end.isoformat(),
                    "latitude": o.latitude,
                    "longitude": o.longitude,
                    "description": o.description,
                    "confidence": o.confidence,
                    "evidence_id": o.evidence_id,
                    "human_verified": o.human_verified
                } for o in observations
            ],
            "contradictions": [
                {
                    "contradiction_id": c.contradiction_id,
                    "severity": c.severity,
                    "reason": c.reason,
                    "required_speed_kmh": c.required_speed_kmh
                } for c in contradictions
            ],
            "candidate_routes": [
                {
                    "route_label": r.route_label,
                    "probability": r.probability,
                    "distance_meters": r.distance_meters,
                    "duration_seconds": r.estimated_duration_seconds,
                    "supporting_evidence": r.supporting_evidence_ids,
                    "gaps": r.unexplained_gaps_json
                } for r in routes
            ],
            "recommended_investigative_leads": [
                {
                    "lead_id": l.lead_id,
                    "priority": l.priority,
                    "title": l.title,
                    "description": l.description,
                    "target_camera": l.target_camera_id,
                    "rationale": l.rationale
                } for l in leads
            ],
            "audit_trail_summary": [
                {
                    "action": a.action,
                    "user_id": a.user_id,
                    "timestamp": a.timestamp.isoformat(),
                    "reason": a.reason,
                    "hash": a.new_hash
                } for a in audit_logs[:20]
            ]
        }

        return report
