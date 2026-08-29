"""Evidence gap discovery and prioritized investigative lead generator."""
from datetime import datetime, timedelta
from typing import List, Dict, Any
from geopy.distance import geodesic
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete

from backend.core.constants import LeadPriority
from backend.models.models import (
    Camera, CandidateRoute, InvestigativeLead, Observation, generate_uuid
)


class GapAnalysisEngine:
    @staticmethod
    def haversine_distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        return float(geodesic((lat1, lon1), (lat2, lon2)).meters)

    @classmethod
    async def analyze_gaps_and_generate_leads(
        cls,
        db: AsyncSession,
        case_id: str
    ) -> List[InvestigativeLead]:
        """
        Identify evidence gaps along candidate movement corridors and cross-reference
        with configured authorized cameras to produce actionable investigative leads.
        """
        # Fetch candidate routes
        r_stmt = select(CandidateRoute).where(CandidateRoute.case_id == case_id)
        r_result = await db.execute(r_stmt)
        routes = list(r_result.scalars().all())

        # Fetch authorized cameras
        c_stmt = select(Camera).where(Camera.enabled == True)
        c_result = await db.execute(c_stmt)
        cameras = list(c_result.scalars().all())

        # Fetch observations
        o_stmt = select(Observation).where(Observation.case_id == case_id).order_by(Observation.timestamp_start.asc())
        o_result = await db.execute(o_stmt)
        observations = list(o_result.scalars().all())

        if not observations or not cameras:
            return []

        # Clear existing leads for case
        await db.execute(delete(InvestigativeLead).where(InvestigativeLead.case_id == case_id))

        new_leads = []

        # Analyze each gap in candidate routes
        all_gaps = []
        for r in routes:
            for g in r.unexplained_gaps_json:
                all_gaps.append(g)

        # Cross-reference gaps against authorized cameras
        for gap in all_gaps:
            start_pt = gap.get("start_point")
            end_pt = gap.get("end_point")
            if not start_pt or not end_pt:
                continue

            gap_start_time = datetime.fromisoformat(gap["start_time"])
            gap_end_time = datetime.fromisoformat(gap["end_time"])

            # Check if any camera sits near the corridor between start and end point
            for cam in cameras:
                dist_to_start = cls.haversine_distance_meters(cam.latitude, cam.longitude, start_pt[0], start_pt[1])
                dist_to_end = cls.haversine_distance_meters(cam.latitude, cam.longitude, end_pt[0], end_pt[1])

                # If camera is within 1500m of the gap zone
                if dist_to_start < 1500.0 or dist_to_end < 1500.0:
                    lead_title = f"Review authorized camera {cam.camera_name} ({cam.camera_id})"
                    desc = (
                        f"Review authorized camera {cam.camera_name} between "
                        f"{gap_start_time.strftime('%H:%M')} and {gap_end_time.strftime('%H:%M UTC')}."
                    )
                    rationale = (
                        f"{cam.camera_name} covers an intersection / corridor between last known sighting "
                        f"and subsequent observation. Reviewing this footage can close a {gap.get('gap_duration_minutes', 0)} min gap "
                        f"and discriminate between candidate movement hypotheses."
                    )

                    lead = InvestigativeLead(
                        case_id=case_id,
                        priority=LeadPriority.HIGH.value,
                        title=lead_title,
                        description=desc,
                        target_camera_id=cam.camera_id,
                        target_time_start=gap_start_time,
                        target_time_end=gap_end_time,
                        rationale=rationale,
                        information_value_score=0.88,
                        route_discrimination_details={
                            "gap_duration_minutes": gap.get("gap_duration_minutes"),
                            "camera_location": [cam.latitude, cam.longitude],
                            "camera_name": cam.camera_name
                        },
                        status="PENDING_REVIEW"
                    )
                    db.add(lead)
                    new_leads.append(lead)

        await db.commit()
        return new_leads
