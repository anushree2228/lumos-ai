"""Automated integration tests for Connectors Grid and Mock Simulation Engine."""
import pytest
from httpx import AsyncClient, ASGITransport
from backend.main import app


@pytest.mark.asyncio
async def test_list_connectors():
    """Verify that all 14 connectors are returned with health and telemetry."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/connectors")
        assert res.status_code == 200
        connectors = res.json()
        assert len(connectors) == 14

        # Verify essential connectors exist
        conn_ids = [c["connector_id"] for c in connectors]
        assert "uidai_aadhaar" in conn_ids
        assert "safe_city_cctv" in conn_ids
        assert "telecom_cms_lbs" in conn_ids
        assert "fastag_netc" in conn_ids
        assert "cctns_icjs" in conn_ids


@pytest.mark.asyncio
async def test_connector_diagnostic_ping():
    """Verify diagnostic handshake test endpoint for UIDAI Aadhaar."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post("/api/connectors/uidai_aadhaar/test")
        assert res.status_code == 200
        data = res.json()
        assert data["connector_id"] == "uidai_aadhaar"
        assert data["tls_version"] == "TLSv1.3"
        assert data["handshake_successful"] is True
        assert "latency_ms" in data


@pytest.mark.asyncio
async def test_connector_configuration_update():
    """Verify updating warrant reference and configuration on a connector."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post("/api/connectors/telecom_cms_lbs/configure", json={
            "warrant_reference": "COURT-ORD-2026-9912"
        })
        assert res.status_code == 200
        data = res.json()
        assert data["success"] is True
        assert data["connector"]["status"] == "CONNECTED"


@pytest.mark.asyncio
async def test_mock_simulation_flow():
    """Verify that mock simulation creates case, extracts features, spots sightings, and reconstructs routes."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post("/api/mock/simulate", data={
            "full_name": "Test Persona Rahul",
            "age": "24",
            "gender": "Male",
            "clothing_description": "Navy hoodie, blue jeans, white shoes",
            "last_seen_location": "Central Railway Station Concourse",
            "last_seen_time_minutes_ago": "45"
        })
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "SIMULATION_SUCCESS"
        assert data["spotted_cameras_count"] >= 4
        assert len(data["sightings"]) >= 4
        assert data["leads_generated"] >= 1
        assert "candidate_routes" in data


@pytest.mark.asyncio
async def test_mock_reset():
    """Verify resetting the demo simulation state."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post("/api/mock/reset")
        assert res.status_code == 200
        assert res.json()["status"] == "RESET_SUCCESS"
