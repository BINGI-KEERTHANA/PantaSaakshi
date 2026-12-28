from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["app"] == "PantaSaakshi"
    assert data["version"] == "0.2.0"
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


def test_production_static_serving_and_spa_fallback():
    # 1. Root serves index.html
    root_res = client.get("/")
    assert root_res.status_code == 200
    assert "పంటసాక్షి" in root_res.text or "<!doctype html>" in root_res.text

    # 2. SPA client route fallback
    spa_res = client.get("/receipt")
    assert spa_res.status_code == 200
    assert "<div id=\"root\"></div>" in spa_res.text

    # 3. Static asset route
    asset_res = client.get("/assets/index-BewnIAzL.css")
    assert asset_res.status_code in (200, 404)  # 200 if built file matches hash

    # 4. API 404 does not return SPA HTML
    api_404 = client.get("/api/unknown_route_xyz")
    assert api_404.status_code == 404
    assert api_404.headers.get("content-type", "").startswith("application/json")
