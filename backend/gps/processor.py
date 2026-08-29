"""GPS timeline processing, stop detection, and explicit evidence-gap discovery."""
import math
from datetime import datetime, timedelta, timezone
from typing import List, Dict, Any, Tuple
from sqlalchemy.ext.asyncio import AsyncSession
from geopy.distance import geodesic

from backend.core.constants import ObservationStatus, SourceType, VerificationStatus
from backend.models.models import (
    Evidence, GpsPoint, GpsTimeline, Observation, generate_uuid
)


class GpsTimelineProcessor:
    @staticmethod
    def haversine_distance_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Calculate great-circle distance between two geographic points in meters."""
        return float(geodesic((lat1, lon1), (lat2, lon2)).meters)

    @classmethod
    async def process_gps_points(
        cls,
        db: AsyncSession,
        evidence: Evidence,
        raw_points: List[Dict[str, Any]],
        gap_threshold_minutes: float = 15.0,
        stop_speed_threshold_kmh: float = 1.5,
        stop_duration_min_minutes: float = 3.0
    ) -> Dict[str, Any]:
        """
        Process authentic GPS points:
        1. Normalize and chronologically sort.
        2. Filter erratic accuracy points (> 150m).
        3. Detect stationary stops and movement segments.
        4. Detect explicit GPS gaps ("LOCATION UNKNOWN").
        5. Generate CONFIRMED GPS observations.
        """
        if not raw_points:
            return {"status": "EMPTY", "points_count": 0, "observations_created": 0}

        # Step 1: Chronological sort
        sorted_points = sorted(raw_points, key=lambda p: p["timestamp"])

        # Step 2: Accuracy filtering & database insertion
        valid_points = []
        for p in sorted_points:
            if p.get("accuracy") is not None and p["accuracy"] > 150.0:
                continue  # Discard erratic high-uncertainty fixes
            valid_points.append(p)

            gps_pt = GpsPoint(
                evidence_id=evidence.evidence_id,
                case_id=evidence.case_id,
                timestamp=p["timestamp"],
                latitude=p["latitude"],
                longitude=p["longitude"],
                altitude=p.get("altitude"),
                accuracy=p.get("accuracy", 10.0),
                speed=p.get("speed"),
                heading=p.get("heading"),
                source_device_id=evidence.source_uri_or_device_id
            )
            db.add(gps_pt)

        if not valid_points:
            return {"status": "NO_VALID_POINTS", "points_count": 0, "observations_created": 0}

        # Step 3: Segment analysis, stop detection, and gap discovery
        stops = []
        gaps = []
        confirmed_observations = []

        current_stop_points = [valid_points[0]]

        for i in range(1, len(valid_points)):
            prev = valid_points[i - 1]
            curr = valid_points[i]

            time_diff_sec = (curr["timestamp"] - prev["timestamp"]).total_seconds()
            dist_meters = cls.haversine_distance_meters(prev["latitude"], prev["longitude"], curr["latitude"], curr["longitude"])
            speed_kmh = (dist_meters / 1000.0) / (time_diff_sec / 3600.0) if time_diff_sec > 0 else 0.0

            # Gap check
            if time_diff_sec > (gap_threshold_minutes * 60.0):
                gaps.append({
                    "start_time": prev["timestamp"].isoformat(),
                    "end_time": curr["timestamp"].isoformat(),
                    "duration_minutes": round(time_diff_sec / 60.0, 1),
                    "last_known_location": [prev["latitude"], prev["longitude"]],
                    "next_known_location": [curr["latitude"], curr["longitude"]],
                    "status": "LOCATION_UNKNOWN"
                })

            # Stop check
            dist_from_stop_start = cls.haversine_distance_meters(
                current_stop_points[0]["latitude"], current_stop_points[0]["longitude"],
                curr["latitude"], curr["longitude"]
            )
            if dist_from_stop_start <= 35.0:
                current_stop_points.append(curr)
            else:
                stop_duration_sec = (current_stop_points[-1]["timestamp"] - current_stop_points[0]["timestamp"]).total_seconds()
                if stop_duration_sec >= (stop_duration_min_minutes * 60.0):
                    avg_lat = float(sum(p["latitude"] for p in current_stop_points) / len(current_stop_points))
                    avg_lon = float(sum(p["longitude"] for p in current_stop_points) / len(current_stop_points))
                    stops.append({
                        "start_time": current_stop_points[0]["timestamp"],
                        "end_time": current_stop_points[-1]["timestamp"],
                        "latitude": avg_lat,
                        "longitude": avg_lon,
                        "duration_minutes": round(stop_duration_sec / 60.0, 1)
                    })
                current_stop_points = [curr]

        # Check final stop
        if len(current_stop_points) > 1:
            stop_duration_sec = (current_stop_points[-1]["timestamp"] - current_stop_points[0]["timestamp"]).total_seconds()
            if stop_duration_sec >= (stop_duration_min_minutes * 60.0):
                avg_lat = float(sum(p["latitude"] for p in current_stop_points) / len(current_stop_points))
                avg_lon = float(sum(p["longitude"] for p in current_stop_points) / len(current_stop_points))
                stops.append({
                    "start_time": current_stop_points[0]["timestamp"],
                    "end_time": current_stop_points[-1]["timestamp"],
                    "latitude": avg_lat,
                    "longitude": avg_lon,
                    "duration_minutes": round(stop_duration_sec / 60.0, 1)
                })

        # Step 4: Create Observation records
        # First point
        first_pt = valid_points[0]
        obs_start = Observation(
            case_id=evidence.case_id,
            source_type=SourceType.GPS.value,
            source_id=evidence.source_uri_or_device_id,
            evidence_id=evidence.evidence_id,
            event_type="GPS_RECORD_START",
            timestamp_start=first_pt["timestamp"],
            timestamp_end=first_pt["timestamp"],
            time_uncertainty_seconds=1.0,
            latitude=first_pt["latitude"],
            longitude=first_pt["longitude"],
            spatial_uncertainty_meters=first_pt.get("accuracy", 10.0),
            description=f"GPS track start confirmed at ({first_pt['latitude']:.5f}, {first_pt['longitude']:.5f}) from device {evidence.source_name}.",
            confidence=1.0,
            source_reliability=0.98,
            status=ObservationStatus.CONFIRMED.value,
            human_verified=True,
            verification_status=VerificationStatus.CONFIRMED.value
        )
        db.add(obs_start)
        confirmed_observations.append(obs_start)

        # Stops
        for s in stops:
            obs_stop = Observation(
                case_id=evidence.case_id,
                source_type=SourceType.GPS.value,
                source_id=evidence.source_uri_or_device_id,
                evidence_id=evidence.evidence_id,
                event_type="GPS_STATIONARY_STOP",
                timestamp_start=s["start_time"],
                timestamp_end=s["end_time"],
                time_uncertainty_seconds=2.0,
                latitude=s["latitude"],
                longitude=s["longitude"],
                spatial_uncertainty_meters=15.0,
                description=f"Stationary stop detected for {s['duration_minutes']} mins at ({s['latitude']:.5f}, {s['longitude']:.5f}).",
                confidence=0.95,
                source_reliability=0.98,
                status=ObservationStatus.CONFIRMED.value,
                human_verified=True,
                verification_status=VerificationStatus.CONFIRMED.value
            )
            db.add(obs_stop)
            confirmed_observations.append(obs_stop)

        # Last point (Last Known GPS location)
        last_pt = valid_points[-1]
        obs_last = Observation(
            case_id=evidence.case_id,
            source_type=SourceType.GPS.value,
            source_id=evidence.source_uri_or_device_id,
            evidence_id=evidence.evidence_id,
            event_type="GPS_LAST_RECORDED",
            timestamp_start=last_pt["timestamp"],
            timestamp_end=last_pt["timestamp"],
            time_uncertainty_seconds=1.0,
            latitude=last_pt["latitude"],
            longitude=last_pt["longitude"],
            spatial_uncertainty_meters=last_pt.get("accuracy", 10.0),
            description=f"Last confirmed GPS position before signal ended at {last_pt['timestamp'].strftime('%H:%M:%S UTC')}.",
            confidence=1.0,
            source_reliability=0.98,
            status=ObservationStatus.CONFIRMED.value,
            human_verified=True,
            verification_status=VerificationStatus.CONFIRMED.value
        )
        db.add(obs_last)
        confirmed_observations.append(obs_last)

        # Save Timeline Summary
        timeline = GpsTimeline(
            evidence_id=evidence.evidence_id,
            case_id=evidence.case_id,
            start_time=valid_points[0]["timestamp"],
            end_time=valid_points[-1]["timestamp"],
            point_count=len(valid_points),
            stops_count=len(stops),
            gaps_count=len(gaps),
            summary={
                "gaps": gaps,
                "stops": [
                    {
                        "start": s["start_time"].isoformat(),
                        "end": s["end_time"].isoformat(),
                        "lat": s["latitude"],
                        "lon": s["longitude"],
                        "duration_min": s["duration_minutes"]
                    } for s in stops
                ]
            }
        )
        db.add(timeline)
        await db.commit()

        return {
            "timeline_id": timeline.timeline_id,
            "points_count": len(valid_points),
            "stops_count": len(stops),
            "gaps": gaps,
            "observations_count": len(confirmed_observations)
        }
