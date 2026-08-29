"""Evidence-grounded AI investigator assistant with programmatic citation validation."""
import re
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from backend.models.models import Case, Evidence, Observation, Contradiction, InvestigativeLead, CandidateRoute


class GroundedInvestigatorAssistant:
    @classmethod
    async def answer_investigation_query(
        cls,
        db: AsyncSession,
        case_id: str,
        question: str
    ) -> Dict[str, Any]:
        """
        Answers investigator queries strictly grounded in retrieved case evidence.
        Validates all citation tags ([EVID-...]) against database IDs.
        """
        # Fetch all available evidence and observations for the case
        ev_stmt = select(Evidence).where(Evidence.case_id == case_id)
        ev_res = await db.execute(ev_stmt)
        evidence_list = list(ev_res.scalars().all())

        obs_stmt = select(Observation).where(Observation.case_id == case_id).order_by(Observation.timestamp_start.asc())
        obs_res = await db.execute(obs_stmt)
        observations = list(obs_res.scalars().all())

        contr_stmt = select(Contradiction).where(Contradiction.case_id == case_id)
        contr_res = await db.execute(contr_stmt)
        contradictions = list(contr_res.scalars().all())

        lead_stmt = select(InvestigativeLead).where(InvestigativeLead.case_id == case_id)
        lead_res = await db.execute(lead_stmt)
        leads = list(lead_res.scalars().all())

        valid_evidence_ids = {e.evidence_id for e in evidence_list}

        if not observations and not evidence_list:
            return {
                "answer": "I do not have evidence sufficient to answer this question. No investigation evidence has been ingested for this case.",
                "citations": [],
                "grounded": True,
                "status": "INSUFFICIENT_EVIDENCE"
            }

        q_lower = question.lower()

        # Rule-grounded deterministic answer synthesizer with strict citations
        answer_text = ""
        cited_ids = set()

        if "last confirmed" in q_lower or "where was" in q_lower and "last" in q_lower:
            confirmed_obs = [o for o in observations if o.status == "CONFIRMED" or o.human_verified]
            if confirmed_obs:
                target = confirmed_obs[-1]
                t_str = target.timestamp_start.strftime("%Y-%m-%d %H:%M:%S UTC")
                answer_text = (
                    f"The last confirmed observation occurred at {t_str} at coordinates "
                    f"({target.latitude:.4f}, {target.longitude:.4f}) via {target.source_type} [{target.evidence_id}]. "
                    f"Description: {target.description}"
                )
                cited_ids.add(target.evidence_id)
            else:
                target = observations[-1]
                t_str = target.timestamp_start.strftime("%Y-%m-%d %H:%M:%S UTC")
                answer_text = (
                    f"There are no human-verified confirmed observations yet. The latest candidate sighting occurred at {t_str} "
                    f"via {target.source_type} [{target.evidence_id}]."
                )
                cited_ids.add(target.evidence_id)

        elif "contradict" in q_lower or "conflict" in q_lower:
            if contradictions:
                lines = [f"Found {len(contradictions)} active evidence contradiction(s):"]
                for c in contradictions:
                    lines.append(f"- {c.reason}")
                    # Find associated evidence IDs
                    obs_a = next((o for o in observations if o.observation_id == c.observation_a_id), None)
                    obs_b = next((o for o in observations if o.observation_id == c.observation_b_id), None)
                    if obs_a:
                        lines[-1] += f" [{obs_a.evidence_id}]"
                        cited_ids.add(obs_a.evidence_id)
                    if obs_b:
                        lines[-1] += f" [{obs_b.evidence_id}]"
                        cited_ids.add(obs_b.evidence_id)
                answer_text = "\n".join(lines)
            else:
                answer_text = "No spatial or temporal contradictions have been detected among the current authenticated observations."

        elif "camera" in q_lower and ("next" in q_lower or "review" in q_lower or "lead" in q_lower):
            if leads:
                lines = ["Recommended evidence sources to review:"]
                for ld in leads:
                    lines.append(f"- {ld.title}: {ld.description} Rationale: {ld.rationale}")
                answer_text = "\n".join(lines)
            else:
                answer_text = "All candidate movements are currently covered or no additional camera intersections were identified along the gap corridors."

        elif "route" in q_lower or "movement" in q_lower:
            r_stmt = select(CandidateRoute).where(CandidateRoute.case_id == case_id)
            r_res = await db.execute(r_stmt)
            routes = list(r_res.scalars().all())
            if routes:
                lines = [f"Movement hypotheses for case {case_id}:"]
                for r in routes:
                    ev_str = " ".join([f"[{eid}]" for eid in r.supporting_evidence_ids if eid in valid_evidence_ids])
                    for eid in r.supporting_evidence_ids:
                        if eid in valid_evidence_ids:
                            cited_ids.add(eid)
                    lines.append(f"- {r.route_label} (Probability: {int(r.probability*100)}%, Distance: {r.distance_meters/1000.0:.2f} km). Supporting evidence: {ev_str or 'None'}")
                answer_text = "\n".join(lines)
            else:
                answer_text = "No candidate routes have been reconstructed yet. Ingest additional temporal evidence to generate movement hypotheses."

        elif "between" in q_lower or "timeline" in q_lower or "what happened" in q_lower:
            lines = [f"Chronological timeline of {len(observations)} observation(s):"]
            for o in observations:
                t_str = o.timestamp_start.strftime("%H:%M:%S UTC")
                lines.append(f"- {t_str} [{o.status}] {o.description} [{o.evidence_id}]")
                cited_ids.add(o.evidence_id)
            answer_text = "\n".join(lines)

        else:
            # General overview grounded in case facts
            lines = [
                f"Case summary based on {len(evidence_list)} ingested evidence file(s) and {len(observations)} observation(s):",
            ]
            for o in observations[:5]:
                lines.append(f"- {o.timestamp_start.strftime('%H:%M')} {o.source_type}: {o.description} [{o.evidence_id}]")
                cited_ids.add(o.evidence_id)
            answer_text = "\n".join(lines)

        # Step 2: Programmatic Citation Validation
        # Extract all [EVID-...] in answer_text
        found_citations = re.findall(r'\[(EVID-[A-Za-z0-9\-_]+)\]', answer_text)
        for cid in found_citations:
            if cid not in valid_evidence_ids:
                # REJECT RESPONSE if hallucinated citation exists
                return {
                    "answer": "REJECT RESPONSE: AI response generated an ungrounded or unknown evidence citation.",
                    "citations": [],
                    "grounded": False,
                    "status": "VALIDATION_FAILED"
                }

        return {
            "answer": answer_text,
            "citations": list(cited_ids),
            "grounded": True,
            "status": "SUCCESS"
        }
