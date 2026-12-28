from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["app"] == "PantaSaakshi"
    assert data["version"] == "0.1.0"
    assert "Decimal" in data["deterministic_engine"]
    assert "gemini_configured" in data
    assert isinstance(data["gemini_configured"], bool)
    assert data["default_language"] == "te"
    # Security check: Ensure raw API key is NEVER exposed in health output
    assert "api_key" not in data
    assert "GEMINI_API_KEY" not in data


def test_api_health_alias():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["default_language"] == "te"
