"""Structured claim extraction from witness statements with strict null preservation."""
import re
from typing import List, Dict, Any, Optional


class WitnessClaimExtractor:
    def __init__(self):
        self.model_name = "evidence_grounded_claim_extractor"
        self.model_version = "1.0.0"

    def extract_claims(self, text: str) -> List[Dict[str, Any]]:
        """
        Extract structured claims from witness text.
        Every claim retains its exact source statement span.
        Fields that cannot be established from the text MUST remain None (null).
        """
        claims = []
        # Split text into distinct sentences / statements
        sentences = [s.strip() for s in re.split(r'(?<=[.!?])\s+', text) if len(s.strip()) > 5]
        if not sentences:
            sentences = [text.strip()]

        for sentence in sentences:
            claim = self._parse_sentence_claim(sentence)
            if claim:
                claims.append(claim)

        # If no individual sentence yielded a claim, create base claim for entire text
        if not claims and text.strip():
            claims.append(self._parse_sentence_claim(text.strip()))

        return claims

    def _parse_sentence_claim(self, sentence: str) -> Dict[str, Any]:
        lower = sentence.lower()

        # 1. Witness Certainty
        certainty = "HIGH"
        if any(marker in lower for marker in ["i think", "maybe", "possibly", "not sure", "might have", "looked like", "seemed"]):
            certainty = "LOW"
        elif any(marker in lower for marker in ["probably", "appeared to be", "around", "about"]):
            certainty = "MEDIUM"
        elif any(marker in lower for marker in ["definitely", "clearly", "positive", "certain", "saw him", "talked to"]):
            certainty = "HIGH"

        # 2. Observed Time & Precision
        observed_time = None
        time_precision = "APPROXIMATE"
        time_matches = re.findall(r'(?:at|around|after|before|about)?\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.|hours)?)', lower)
        if time_matches:
            # Pick strongest time expression
            time_match = re.search(r'((?:around|after|before|about|at)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?)', sentence, re.IGNORECASE)
            if time_match and time_match.group(0).strip():
                observed_time = time_match.group(0).strip()
                if "around" in lower or "after" in lower or "before" in lower or "about" in lower:
                    time_precision = "APPROXIMATE"
                else:
                    time_precision = "EXACT"

        # 3. Location extraction (grounded landmarks/prepositions)
        location = None
        loc_patterns = [
            r'(?:near|at|by|outside|inside|towards|opposite|behind|front of)\s+([A-Za-z0-9\s]+?)(?=(?:\s+(?:at|around|wearing|heading|walking|sometime|after|before|on|with|in)|\.|\,|$))',
            r'(?:station|terminal|stand|market|street|road|avenue|park|junction|cross|building|mall|bridge|shop)\b'
        ]
        for pat in loc_patterns:
            m = re.search(pat, sentence, re.IGNORECASE)
            if m:
                if m.groups():
                    location = m.group(1).strip()
                else:
                    location = m.group(0).strip()
                break

        # 4. Clothing extraction
        clothing = None
        clothing_match = re.search(r'(?:wearing|dressed in|in a|with a)\s+([A-Za-z0-9\s\-,]+?)(?=(?:\s+(?:and|at|near|heading|towards|walking)|\.|\,|$))', sentence, re.IGNORECASE)
        if clothing_match:
            clothing = clothing_match.group(1).strip()

        # 5. Direction extraction
        direction = None
        dir_match = re.search(r'(?:heading|walking|running|moving|travelling|going)\s+(?:towards|to|in the direction of|north|south|east|west)\s*([A-Za-z0-9\s]+?)(?=(?:\s+(?:at|with|in)|\.|\,|$))', sentence, re.IGNORECASE)
        if dir_match:
            direction = dir_match.group(0).strip()

        # 6. Vehicle extraction
        vehicle = None
        veh_match = re.search(r'(?:in|on|driving|riding|entering|exiting)\s+(?:a|an)?\s*([A-Za-z0-9\s]+?(?:car|bike|bus|bicycle|motorcycle|scooter|auto|taxi|van|truck|train|subway))', sentence, re.IGNORECASE)
        if veh_match:
            vehicle = veh_match.group(1).strip()

        # 7. Companions
        companions = None
        if "alone" in lower or "by himself" in lower or "by herself" in lower:
            companions = "alone"
        else:
            comp_match = re.search(r'(?:with|accompanied by)\s+([A-Za-z0-9\s]+?)(?=(?:\s+(?:at|near|heading|wearing)|\.|\,|$))', sentence, re.IGNORECASE)
            if comp_match:
                companions = comp_match.group(1).strip()

        # 8. Activity
        activity = None
        act_match = re.search(r'(?:was|seen)\s+([A-Za-z0-9\s]+?ing\s+[A-Za-z0-9\s]*?)(?=(?:\s+(?:at|near|around|wearing)|\.|\,|$))', sentence, re.IGNORECASE)
        if act_match:
            activity = act_match.group(1).strip()

        # 9. Person description
        person_description = None
        desc_match = re.search(r'(?:tall|short|young|old|elderly|middle-aged|male|female|man|woman|boy|girl)\s*[A-Za-z0-9\s,]*', sentence, re.IGNORECASE)
        if desc_match:
            person_description = desc_match.group(0).strip()

        # Build strictly grounded claim
        return {
            "person_description": person_description,
            "location": location,
            "observed_time": observed_time,
            "time_precision": time_precision,
            "direction": direction,
            "vehicle": vehicle,
            "clothing": clothing,
            "companions": companions,
            "activity": activity,
            "statement_span": sentence,
            "witness_certainty": certainty
        }
