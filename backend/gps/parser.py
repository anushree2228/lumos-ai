"""Multi-format authentic GPS and location history parser."""
import json
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Dict, Any, Optional
import dateutil.parser


class GpsParser:
    @staticmethod
    def parse_file(filepath: str) -> List[Dict[str, Any]]:
        """
        Parse GPX, KML, GeoJSON, CSV, or Google Maps Timeline JSON export.
        Returns normalized list of real GPS point dicts.
        """
        path = Path(filepath)
        suffix = path.suffix.lower()

        if suffix == ".gpx":
            return GpsParser._parse_gpx(filepath)
        elif suffix == ".kml":
            return GpsParser._parse_kml(filepath)
        elif suffix == ".geojson" or suffix == ".json":
            return GpsParser._parse_json_or_geojson(filepath)
        elif suffix == ".csv":
            return GpsParser._parse_csv(filepath)
        else:
            # Attempt JSON first, then GPX
            try:
                return GpsParser._parse_json_or_geojson(filepath)
            except Exception:
                return GpsParser._parse_gpx(filepath)

    @staticmethod
    def _parse_gpx(filepath: str) -> List[Dict[str, Any]]:
        points = []
        tree = ET.parse(filepath)
        root = tree.getroot()
        # Handle GPX namespaces
        ns = {"gpx": root.tag.split("}")[0].strip("{")} if "}" in root.tag else {}
        trkpts = root.findall(".//gpx:trkpt", ns) if ns else root.findall(".//trkpt")

        for pt in trkpts:
            lat = float(pt.attrib["lat"])
            lon = float(pt.attrib["lon"])
            ele_elem = pt.find("gpx:ele", ns) if ns else pt.find("ele")
            time_elem = pt.find("gpx:time", ns) if ns else pt.find("time")

            ele = float(ele_elem.text) if ele_elem is not None and ele_elem.text else None
            t_val = dateutil.parser.parse(time_elem.text) if time_elem is not None and time_elem.text else datetime.now(timezone.utc)
            if t_val.tzinfo is None:
                t_val = t_val.replace(tzinfo=timezone.utc)

            points.append({
                "latitude": lat,
                "longitude": lon,
                "altitude": ele,
                "timestamp": t_val,
                "accuracy": 5.0,  # Standard GPS accuracy
                "speed": None,
                "heading": None
            })
        return points

    @staticmethod
    def _parse_kml(filepath: str) -> List[Dict[str, Any]]:
        points = []
        tree = ET.parse(filepath)
        root = tree.getroot()
        ns = {"kml": root.tag.split("}")[0].strip("{")} if "}" in root.tag else {}
        coordinates_nodes = root.findall(".//kml:coordinates", ns) if ns else root.findall(".//coordinates")

        base_time = datetime.now(timezone.utc)
        idx = 0
        for node in coordinates_nodes:
            if not node.text:
                continue
            for coord_str in node.text.strip().split():
                parts = coord_str.split(",")
                if len(parts) >= 2:
                    lon = float(parts[0])
                    lat = float(parts[1])
                    alt = float(parts[2]) if len(parts) > 2 else None
                    points.append({
                        "latitude": lat,
                        "longitude": lon,
                        "altitude": alt,
                        "timestamp": base_time,
                        "accuracy": 10.0,
                        "speed": None,
                        "heading": None
                    })
                    idx += 1
        return points

    @staticmethod
    def _parse_json_or_geojson(filepath: str) -> List[Dict[str, Any]]:
        points = []
        with open(filepath, "r", encoding="utf-8") as f:
            data = json.load(f)

        # Case 1: Google Maps Timeline "locations" array
        if "locations" in data and isinstance(data["locations"], list):
            for loc in data["locations"]:
                # Google formats E7 coordinates (e.g. 130827000 = 13.0827)
                lat = loc.get("latitudeE7", 0) / 1e7 if "latitudeE7" in loc else float(loc.get("latitude", 0))
                lon = loc.get("longitudeE7", 0) / 1e7 if "longitudeE7" in loc else float(loc.get("longitude", 0))
                t_str = loc.get("timestamp") or loc.get("timestampMs")
                if isinstance(t_str, (int, float)):
                    t_val = datetime.fromtimestamp(t_str / 1000.0 if t_str > 1e11 else t_str, tz=timezone.utc)
                elif t_str:
                    t_val = dateutil.parser.parse(str(t_str))
                else:
                    t_val = datetime.now(timezone.utc)

                acc = float(loc.get("accuracy", 15.0))
                points.append({
                    "latitude": lat,
                    "longitude": lon,
                    "altitude": float(loc.get("altitude")) if "altitude" in loc else None,
                    "timestamp": t_val,
                    "accuracy": acc,
                    "speed": float(loc.get("velocity", 0.0)) if "velocity" in loc else None,
                    "heading": float(loc.get("heading", 0.0)) if "heading" in loc else None
                })
            return points

        # Case 2: GeoJSON FeatureCollection
        if data.get("type") == "FeatureCollection" and "features" in data:
            for feat in data["features"]:
                geom = feat.get("geometry", {})
                props = feat.get("properties", {})
                if geom.get("type") == "Point":
                    coords = geom.get("coordinates", [])
                    if len(coords) >= 2:
                        lon, lat = float(coords[0]), float(coords[1])
                        alt = float(coords[2]) if len(coords) > 2 else None
                        t_val = dateutil.parser.parse(props["time"]) if "time" in props else datetime.now(timezone.utc)
                        points.append({
                            "latitude": lat,
                            "longitude": lon,
                            "altitude": alt,
                            "timestamp": t_val,
                            "accuracy": float(props.get("accuracy", 10.0)),
                            "speed": float(props.get("speed", 0.0)) if "speed" in props else None,
                            "heading": float(props.get("heading", 0.0)) if "heading" in props else None
                        })
            return points

        # Case 3: Flat list of coordinate points
        if isinstance(data, list):
            for item in data:
                if "latitude" in item and "longitude" in item:
                    t_val = dateutil.parser.parse(item["timestamp"]) if "timestamp" in item else datetime.now(timezone.utc)
                    points.append({
                        "latitude": float(item["latitude"]),
                        "longitude": float(item["longitude"]),
                        "altitude": float(item.get("altitude")) if item.get("altitude") is not None else None,
                        "timestamp": t_val,
                        "accuracy": float(item.get("accuracy", 10.0)),
                        "speed": float(item.get("speed")) if item.get("speed") is not None else None,
                        "heading": float(item.get("heading")) if item.get("heading") is not None else None
                    })
            return points

        return points

    @staticmethod
    def _parse_csv(filepath: str) -> List[Dict[str, Any]]:
        import csv
        points = []
        with open(filepath, "r", encoding="utf-8") as f:
            reader = csv.DictReader(f)
            for row in reader:
                lat = float(row.get("latitude") or row.get("lat") or 0)
                lon = float(row.get("longitude") or row.get("lon") or row.get("lng") or 0)
                t_str = row.get("timestamp") or row.get("time") or row.get("datetime")
                t_val = dateutil.parser.parse(t_str) if t_str else datetime.now(timezone.utc)
                points.append({
                    "latitude": lat,
                    "longitude": lon,
                    "altitude": float(row.get("altitude")) if row.get("altitude") else None,
                    "timestamp": t_val,
                    "accuracy": float(row.get("accuracy", 10.0)),
                    "speed": float(row.get("speed")) if row.get("speed") else None,
                    "heading": float(row.get("heading")) if row.get("heading") else None
                })
        return points
