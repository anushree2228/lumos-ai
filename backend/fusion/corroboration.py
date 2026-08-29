"""Multi-source independent corroboration engine."""
from typing import List, Dict, Any, Tuple
from geopy.distance import geodesic
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from backend.models.models import Observation


class CorroborationEngine:
    @staticmethod
    def haversine_distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        return float(geodesic((lat1, lon1), (lat2, lon2)).meters)

    @classmethod
    async def evaluate_corroboration(
        cls,
        db: AsyncSession,
        case_id: str,
        proximity_meters_threshold: float = 120.0,
        time_window_seconds_threshold: float = 600.0  # 10 minutes
    ) -> List[Dict[str, Any]]:
        """
        Identify independent sources that corroborate each other within spatial and temporal thresholds.
        Filters out syndicated duplicate copies.
        """
        stmt = select(Observation).where(
            Observation.case_id == case_id,
            Observation.latitude.isnot(None),
            Observation.longitude.isnot(None)
        ).order_by(Observation.timestamp_start.asc())

        result = await db.execute(stmt)
        observations = list(result.scalars().all())

        corroboration_clusters: List[Dict[str, Any]] = []

        visited = set()
        for i, obs in enumerate(observations):
            if obs.observation_id in visited:
                continue

            cluster = [obs]
            source_types = {obs.source_type}

            for j in range(i + 1, len(observations)):
                candidate = observations[j]
                if candidate.observation_id in visited:
                    continue

                time_diff = abs((candidate.timestamp_start - obs.timestamp_start).total_seconds())
                if time_diff <= time_window_seconds_threshold:
                    dist = cls.haversine_distance_meters(
                        obs.latitude, obs.longitude,
                        candidate.latitude, candidate.longitude
                    )
                    if dist <= proximity_meters_threshold:
                        cluster.append(candidate)
                        source_types.add(candidate.source_type)

            # If multi-source (more than 1 independent source type or distinct sources)
            if len(cluster) > 1 and len(source_types) > 1:
                for c in cluster:
                    visited.add(c.observation_id)

                cluster_score = min(1.0, 0.5 + (0.15 * len(source_types)))
                corroboration_clusters.append({
                    "cluster_id": f"CORR-{len(corroboration_clusters)+1}",
                    "observation_ids": [c.observation_id for c in cluster],
                    "evidence_ids": [c.evidence_id for c in cluster],
                    "distinct_source_types": list(source_types),
                    "center_lat": float(sum(c.latitude for c in cluster) / len(cluster)),
                    "center_lon": float(sum(c.longitude for c in cluster) / len(cluster)),
                    "earliest_time": min(c.timestamp_start for c in cluster).isoformat(),
                    "latest_time": max(c.timestamp_end for c in cluster).isoformat(),
                    "corroboration_confidence_boost": round(cluster_score, 2),
                    "summary": f"Independent corroboration across {', '.join(source_types)} within {proximity_meters_threshold}m."
                })

        return corroboration_clusters
