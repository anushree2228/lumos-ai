"""Spatiotemporal contradiction and feasibility conflict detector."""
from datetime import datetime
from typing import List, Dict, Any, Tuple
from geopy.distance import geodesic
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from backend.core.constants import ContradictionSeverity
from backend.models.models import Observation, Contradiction, generate_uuid


class ContradictionDetector:
    @staticmethod
    def haversine_distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        return float(geodesic((lat1, lon1), (lat2, lon2)).meters)

    @classmethod
    async def detect_contradictions(
        cls,
        db: AsyncSession,
        case_id: str,
        max_pedestrian_speed_kmh: float = 8.0,
        max_vehicle_speed_kmh: float = 120.0
    ) -> List[Contradiction]:
        """
        Analyze all spatial/temporal observations for a case to find physical travel impossibilities.
        Creates Contradiction records with explicit speed/distance rationale.
        """
        stmt = select(Observation).where(
            Observation.case_id == case_id,
            Observation.latitude.isnot(None),
            Observation.longitude.isnot(None)
        ).order_by(Observation.timestamp_start.asc())

        result = await db.execute(stmt)
        observations = list(result.scalars().all())

        new_contradictions = []

        for i in range(len(observations)):
            for j in range(i + 1, len(observations)):
                obs_a = observations[i]
                obs_b = observations[j]

                # Calculate time difference in seconds
                t_a = obs_a.timestamp_start
                t_b = obs_b.timestamp_start
                time_diff_sec = abs((t_b - t_a).total_seconds())

                dist_meters = cls.haversine_distance_meters(
                    obs_a.latitude, obs_a.longitude,
                    obs_b.latitude, obs_b.longitude
                )

                # Avoid checking observations that are practically at the same location (distance < 50m)
                if dist_meters < 50.0:
                    continue

                if time_diff_sec == 0:
                    # Same exact timestamp at different physical locations
                    speed_kmh = 9999.0
                else:
                    speed_kmh = (dist_meters / 1000.0) / (time_diff_sec / 3600.0)

                # Check for severity
                if speed_kmh > max_vehicle_speed_kmh:
                    reason = (
                        f"POTENTIAL CONTRADICTION (HIGH): Observation {obs_a.observation_id} ({obs_a.source_type}) and "
                        f"{obs_b.observation_id} ({obs_b.source_type}) are {dist_meters/1000.0:.2f} km apart with only "
                        f"{time_diff_sec/60.0:.1f} mins difference. Requires impossible travel speed of {speed_kmh:.1f} km/h."
                    )
                    contradiction = Contradiction(
                        case_id=case_id,
                        observation_a_id=obs_a.observation_id,
                        observation_b_id=obs_b.observation_id,
                        severity=ContradictionSeverity.HIGH.value,
                        reason=reason,
                        distance_meters=dist_meters,
                        time_diff_seconds=time_diff_sec,
                        required_speed_kmh=round(speed_kmh, 1),
                        status="ACTIVE"
                    )
                    db.add(contradiction)
                    new_contradictions.append(contradiction)
                elif speed_kmh > max_pedestrian_speed_kmh and (obs_a.source_type == "WITNESS" or obs_b.source_type == "WITNESS"):
                    reason = (
                        f"POTENTIAL CONTRADICTION (MEDIUM): Sighting {obs_a.observation_id} and {obs_b.observation_id} "
                        f"require speed of {speed_kmh:.1f} km/h. Unlikely on foot without unrecorded motor transit."
                    )
                    contradiction = Contradiction(
                        case_id=case_id,
                        observation_a_id=obs_a.observation_id,
                        observation_b_id=obs_b.observation_id,
                        severity=ContradictionSeverity.MEDIUM.value,
                        reason=reason,
                        distance_meters=dist_meters,
                        time_diff_seconds=time_diff_sec,
                        required_speed_kmh=round(speed_kmh, 1),
                        status="ACTIVE"
                    )
                    db.add(contradiction)
                    new_contradictions.append(contradiction)

        await db.commit()
        return new_contradictions
