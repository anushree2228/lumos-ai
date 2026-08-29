"""Objective evidence-quality and witness reliability calculations."""
from datetime import datetime, timezone
from typing import Dict, Any, Optional


class WitnessReliabilityCalculator:
    @staticmethod
    def calculate_evidence_quality(
        claim: Dict[str, Any],
        statement_time: datetime,
        event_time_approx: Optional[datetime] = None,
        relationship: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Calculate evidence-quality characteristics without making moral truth/lie judgments.
        Keeps SOURCE_RELIABILITY separate from OBSERVATION_CONFIDENCE.
        """
        # 1. Timestamp Specificity (0.0 to 1.0)
        time_precision = claim.get("time_precision", "APPROXIMATE")
        if time_precision == "EXACT":
            time_score = 0.95
        elif time_precision == "APPROXIMATE":
            time_score = 0.70
        else:
            time_score = 0.40

        # 2. Location Specificity (0.0 to 1.0)
        location = claim.get("location")
        if location and len(location) > 3:
            loc_score = 0.85
        elif location:
            loc_score = 0.60
        else:
            loc_score = 0.30

        # 3. Description Specificity (garments, direction, vehicle)
        details_count = sum(1 for k in ["clothing", "direction", "vehicle", "activity", "person_description"] if claim.get(k) is not None)
        desc_score = min(1.0, 0.4 + (details_count * 0.15))

        # 4. Interview Delay / Time Elapsed
        delay_score = 0.90
        if event_time_approx:
            diff_hours = abs((statement_time - event_time_approx).total_seconds()) / 3600.0
            if diff_hours < 4:
                delay_score = 0.95
            elif diff_hours < 24:
                delay_score = 0.85
            elif diff_hours < 72:
                delay_score = 0.70
            else:
                delay_score = 0.50

        # 5. Witness Certainty
        certainty = claim.get("witness_certainty", "MEDIUM")
        certainty_weight = 0.90 if certainty == "HIGH" else (0.65 if certainty == "MEDIUM" else 0.40)

        # Source Reliability: Inherent credibility of source protocol (e.g. verified identity, prompt reporting)
        source_reliability = float(0.6 * delay_score + 0.4 * (0.9 if relationship else 0.8))

        # Observation Confidence: Specificity and certainty of the particular sighting
        observation_confidence = float(
            0.30 * time_score +
            0.25 * loc_score +
            0.25 * desc_score +
            0.20 * certainty_weight
        )

        return {
            "source_reliability": round(source_reliability, 3),
            "observation_confidence": round(observation_confidence, 3),
            "metrics": {
                "timestamp_specificity": round(time_score, 2),
                "location_specificity": round(loc_score, 2),
                "description_specificity": round(desc_score, 2),
                "reporting_delay_score": round(delay_score, 2),
                "witness_certainty": certainty
            }
        }
