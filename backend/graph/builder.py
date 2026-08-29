"""Evidence Graph constructor connecting entities, observations, and algorithmic relationships."""
from datetime import datetime, timezone
from typing import Dict, Any, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete

from backend.models.models import (
    Case, CaseSubject, Evidence, Observation, Camera, Witness,
    CandidateRoute, Contradiction, GraphNode, GraphEdge, generate_uuid
)


class EvidenceGraphBuilder:
    @classmethod
    async def build_case_graph(cls, db: AsyncSession, case_id: str) -> Dict[str, Any]:
        """
        Construct directed multi-relational evidence graph with rigorous provenance on every edge.
        """
        # Clear existing graph nodes/edges for this case
        await db.execute(delete(GraphEdge).where(GraphEdge.case_id == case_id))
        await db.execute(delete(GraphNode).where(GraphNode.case_id == case_id))

        nodes: List[GraphNode] = []
        edges: List[GraphEdge] = []

        # 1. Subject / Person Node
        subj_stmt = select(CaseSubject).where(CaseSubject.case_id == case_id)
        subj_res = await db.execute(subj_stmt)
        subjects = list(subj_res.scalars().all())

        person_node_id = None
        for s in subjects:
            p_node = GraphNode(
                case_id=case_id,
                node_type="PERSON",
                label=s.full_name,
                entity_id=s.subject_id,
                properties_json={"age": s.age, "clothing": s.clothing_description}
            )
            db.add(p_node)
            nodes.append(p_node)
            person_node_id = p_node.node_id

        # 2. Observations
        obs_stmt = select(Observation).where(Observation.case_id == case_id).order_by(Observation.timestamp_start.asc())
        obs_res = await db.execute(obs_stmt)
        observations = list(obs_res.scalars().all())

        obs_nodes_map: Dict[str, str] = {}
        for o in observations:
            o_node = GraphNode(
                case_id=case_id,
                node_type="OBSERVATION",
                label=f"{o.source_type} ({o.timestamp_start.strftime('%H:%M')})",
                entity_id=o.observation_id,
                properties_json={
                    "status": o.status,
                    "confidence": o.confidence,
                    "evidence_id": o.evidence_id,
                    "lat": o.latitude,
                    "lon": o.longitude
                }
            )
            db.add(o_node)
            nodes.append(o_node)
            obs_nodes_map[o.observation_id] = o_node.node_id

            # Edge: Person -> Observation
            if person_node_id:
                edge_type = "OBSERVED_AT" if o.status == "CONFIRMED" else "POSSIBLY_SAME_PERSON"
                edge = GraphEdge(
                    case_id=case_id,
                    source_node_id=person_node_id,
                    target_node_id=o_node.node_id,
                    relation_type=edge_type,
                    confidence=o.confidence or 0.8,
                    reason=f"Observation {o.observation_id} derived from {o.source_type} under evidence {o.evidence_id}",
                    algorithm="MULTI_SOURCE_ASSOCIATION",
                    evidence_references=[o.evidence_id]
                )
                db.add(edge)
                edges.append(edge)

        # 3. Temporal Sequence Edges (Chronological BEFORE / AFTER)
        for i in range(len(observations) - 1):
            curr_obs = observations[i]
            next_obs = observations[i + 1]
            c_node_id = obs_nodes_map.get(curr_obs.observation_id)
            n_node_id = obs_nodes_map.get(next_obs.observation_id)
            if c_node_id and n_node_id:
                t_diff = (next_obs.timestamp_start - curr_obs.timestamp_start).total_seconds()
                edge = GraphEdge(
                    case_id=case_id,
                    source_node_id=c_node_id,
                    target_node_id=n_node_id,
                    relation_type="BEFORE",
                    confidence=1.0,
                    reason=f"Sequential movement interval ({round(t_diff/60.0, 1)} minutes)",
                    algorithm="CHRONOLOGICAL_ORDERING",
                    evidence_references=[curr_obs.evidence_id, next_obs.evidence_id]
                )
                db.add(edge)
                edges.append(edge)

        # 4. Contradiction Edges
        contr_stmt = select(Contradiction).where(Contradiction.case_id == case_id)
        contr_res = await db.execute(contr_stmt)
        contradictions = list(contr_res.scalars().all())

        for c in contradictions:
            node_a = obs_nodes_map.get(c.observation_a_id)
            node_b = obs_nodes_map.get(c.observation_b_id)
            if node_a and node_b:
                c_edge = GraphEdge(
                    case_id=case_id,
                    source_node_id=node_a,
                    target_node_id=node_b,
                    relation_type="CONTRADICTS",
                    confidence=1.0,
                    reason=c.reason,
                    algorithm="SPATIOTEMPORAL_FEASIBILITY",
                    evidence_references=[]
                )
                db.add(c_edge)
                edges.append(c_edge)

        # 5. Candidate Routes
        route_stmt = select(CandidateRoute).where(CandidateRoute.case_id == case_id)
        route_res = await db.execute(route_stmt)
        routes = list(route_res.scalars().all())

        for r in routes:
            r_node = GraphNode(
                case_id=case_id,
                node_type="ROUTE",
                label=r.route_label,
                entity_id=r.route_id,
                properties_json={"probability": r.probability, "distance_m": r.distance_meters}
            )
            db.add(r_node)
            nodes.append(r_node)

            for eid in r.supporting_evidence_ids:
                # Find matching observation node
                matching_obs = [o for o in observations if o.evidence_id == eid]
                for mo in matching_obs:
                    mo_node_id = obs_nodes_map.get(mo.observation_id)
                    if mo_node_id:
                        edge = GraphEdge(
                            case_id=case_id,
                            source_node_id=r_node.node_id,
                            target_node_id=mo_node_id,
                            relation_type="DERIVED_FROM",
                            confidence=r.probability,
                            reason=f"Candidate hypothesis supported by evidence {eid}",
                            algorithm="PROBABILISTIC_ROUTE_FUSION",
                            evidence_references=[eid]
                        )
                        db.add(edge)
                        edges.append(edge)

        await db.commit()

        return {
            "nodes": [
                {
                    "id": n.node_id,
                    "type": n.node_type,
                    "label": n.label,
                    "entity_id": n.entity_id,
                    "properties": n.properties_json
                } for n in nodes
            ],
            "edges": [
                {
                    "id": e.edge_id,
                    "source": e.source_node_id,
                    "target": e.target_node_id,
                    "relation": e.relation_type,
                    "confidence": e.confidence,
                    "reason": e.reason,
                    "algorithm": e.algorithm,
                    "evidence_references": e.evidence_references
                } for e in edges
            ]
        }
