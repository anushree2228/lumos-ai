"""Travel Envelope reachable polygon calculation based on physical transport limits."""
import math
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from shapely.geometry import Point, Polygon, mapping


class TravelEnvelopeEngine:
    @staticmethod
    def calculate_reachable_envelope(
        last_lat: float,
        last_lon: float,
        last_timestamp: datetime,
        current_timestamp: Optional[datetime] = None,
        max_walking_speed_kmh: float = 5.0,
        max_transit_speed_kmh: float = 60.0
    ) -> Dict[str, Any]:
        """
        Calculates the physical reachable travel envelope from the last confirmed location.
        Explicitly labelled as 'TRAVEL ENVELOPE' (a reachable boundary), NEVER 'Person Location'.
        """
        now = current_timestamp or datetime.now(timezone.utc)
        if last_timestamp.tzinfo is None:
            last_timestamp = last_timestamp.replace(tzinfo=timezone.utc)
        if now.tzinfo is None:
            now = now.replace(tzinfo=timezone.utc)

        elapsed_seconds = max(0.0, (now - last_timestamp).total_seconds())
        elapsed_hours = elapsed_seconds / 3600.0

        # Walking radius in km
        walking_radius_km = elapsed_hours * max_walking_speed_kmh
        # Transit / Vehicle radius in km
        transit_radius_km = elapsed_hours * max_transit_speed_kmh

        # Cap radius to reasonable maximum to avoid infinite bounds if days have passed
        walking_radius_km = min(walking_radius_km, 50.0)
        transit_radius_km = min(transit_radius_km, 300.0)

        # Generate approximate polygon coordinates (32 vertices)
        def generate_circle_polygon(lat: float, lon: float, radius_km: float, num_points: int = 32) -> List[List[float]]:
            coords = []
            # 1 deg latitude ~ 111.32 km
            # 1 deg longitude ~ 111.32 * cos(lat) km
            lat_deg_radius = radius_km / 111.32
            lon_deg_radius = radius_km / (111.32 * math.cos(math.radians(lat)) + 1e-6)

            for i in range(num_points):
                angle = (2 * math.pi * i) / num_points
                d_lat = lat_deg_radius * math.sin(angle)
                d_lon = lon_deg_radius * math.cos(angle)
                coords.append([round(lon + d_lon, 6), round(lat + d_lat, 6)])
            coords.append(coords[0])  # Close polygon
            return coords

        walking_polygon = generate_circle_polygon(last_lat, last_lon, walking_radius_km)
        transit_polygon = generate_circle_polygon(last_lat, last_lon, transit_radius_km)

        return {
            "type": "TRAVEL_ENVELOPE",
            "last_confirmed_location": [last_lat, last_lon],
            "last_confirmed_timestamp": last_timestamp.isoformat(),
            "calculation_timestamp": now.isoformat(),
            "elapsed_minutes": round(elapsed_seconds / 60.0, 1),
            "walking_envelope": {
                "radius_meters": round(walking_radius_km * 1000.0, 1),
                "geojson": {
                    "type": "Feature",
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [walking_polygon]
                    },
                    "properties": {
                        "mode": "WALKING",
                        "speed_kmh": max_walking_speed_kmh
                    }
                }
            },
            "transit_envelope": {
                "radius_meters": round(transit_radius_km * 1000.0, 1),
                "geojson": {
                    "type": "Feature",
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [transit_polygon]
                    },
                    "properties": {
                        "mode": "TRANSIT_OR_VEHICLE",
                        "speed_kmh": max_transit_speed_kmh
                    }
                }
            }
        }
