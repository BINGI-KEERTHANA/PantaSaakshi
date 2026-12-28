from decimal import Decimal
from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)


def test_validate_endpoint_valid_payload():
    """Verify /api/transactions/validate with complete, valid inputs."""
    payload = {
        "crop_name": "వరి (Paddy)",
        "gross_weight": "10.00",
        "gross_weight_unit": "quintal",
        "weight_deduction": "20.00",
        "weight_deduction_unit": "kg",
        "agreed_rate": "2400.00",
        "rate_unit": "quintal",
        "additional_charges": "200.00",
        "received_payment": "22500.00",
        "confirmed_by_farmer": True,
    }
    response = client.post("/api/transactions/validate", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["is_valid_for_calculation"] is True
    assert len(data["validation_errors"]) == 0
    assert data["normalized_preview"] is not None
    assert data["normalized_preview"]["gross_weight_quintals"] == "10.00"
    assert data["normalized_preview"]["net_weight_quintals"] == "9.80"
    assert data["normalized_preview"]["estimated_gross_amount_inr"] == "23520.00"

    # When unconfirmed, validation reports valid preview but is_valid_for_calculation is False with warning
    unconfirmed_payload = dict(payload)
    unconfirmed_payload["confirmed_by_farmer"] = False
    unconf_res = client.post("/api/transactions/validate", json=unconfirmed_payload)
    assert unconf_res.status_code == 200
    unconf_data = unconf_res.json()
    assert unconf_data["is_valid_for_calculation"] is False
    assert any("Farmer confirmation pending" in w for w in unconf_data["warnings"])


def test_validate_endpoint_missing_deduction_flagged():
    """Verify validate endpoint flags missing weight deduction and never assumes zero."""
    payload = {
        "crop_name": "వరి (Paddy)",
        "gross_weight": "10.00",
        "gross_weight_unit": "quintal",
        "weight_deduction": None,  # Missing!
        "agreed_rate": "2400.00",
        "additional_charges": "200.00",
    }
    response = client.post("/api/transactions/validate", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["is_valid_for_calculation"] is False
    assert any("weight_deduction" in item for item in data["missing_fields"] + data["validation_errors"])


def test_validate_endpoint_bag_unit_without_kg_per_bag():
    """Verify bag unit without kg_per_bag is flagged as invalid."""
    payload = {
        "crop_name": "వరి (Paddy)",
        "gross_weight": "15",
        "gross_weight_unit": "bag",
        "kg_per_bag": None,  # Missing bag weight!
        "weight_deduction": "0",
        "agreed_rate": "2400.00",
        "additional_charges": "100.00",
    }
    response = client.post("/api/transactions/validate", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["is_valid_for_calculation"] is False
    assert any("kg_per_bag" in item for item in data["missing_fields"] + data["validation_errors"])


def test_verify_endpoint_strictly_requires_farmer_confirmation():
    """
    Verify /api/transactions/verify rejects calculation when confirmed_by_farmer is False.
    """
    payload = {
        "crop_name": "వరి (Paddy)",
        "gross_weight": "10.00",
        "gross_weight_unit": "quintal",
        "weight_deduction": "20.00",
        "weight_deduction_unit": "kg",
        "agreed_rate": "2400.00",
        "rate_unit": "quintal",
        "additional_charges": "200.00",
        "received_payment": "22500.00",
        "confirmed_by_farmer": False,  # Not confirmed!
    }
    response = client.post("/api/transactions/verify", json=payload)
    assert response.status_code == 422
    data = response.json()
    detail = str(data["detail"])
    assert "రైతు ఆమోదం లేకుండా" in detail or "farmer confirmation" in detail.lower()


def test_verify_endpoint_successful_calculation_with_steps():
    """
    Verify /api/transactions/verify computes ₹23,320 expected and ₹820 shortfall
    and provides transparent step breakdown.
    """
    payload = {
        "crop_name": "వరి (Paddy)",
        "gross_weight": "10.00",
        "gross_weight_unit": "quintal",
        "weight_deduction": "20.00",
        "weight_deduction_unit": "kg",
        "agreed_rate": "2400.00",
        "rate_unit": "quintal",
        "additional_charges": "200.00",
        "received_payment": "22500.00",
        "confirmed_by_farmer": True,
    }
    response = client.post("/api/transactions/verify", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["net_weight_quintals"] == "9.80"
    assert data["expected_payment_inr"] == "23320.00"
    assert data["received_payment_inr"] == "22500.00"
    assert data["payment_difference_inr"] == "820.00"
    assert data["is_shortfall"] is True
    assert data["steps"] is not None
    assert "10.00" in data["steps"]["step_1_gross_weight"]
    assert "23320.00" in data["steps"]["step_7_net_expected_payment"]
    assert "820.00" in data["steps"]["step_8_payment_reconciliation"]

    # Verify backwards-compatible /api/calculate alias returns identical values
    alias_response = client.post("/api/calculate", json=payload)
    assert alias_response.status_code == 200
    alias_data = alias_response.json()
    assert alias_data["expected_payment_inr"] == "23320.00"
    assert alias_data["payment_difference_inr"] == "820.00"


def test_msp_catalogue_endpoint():
    """Verify GET /api/msp/crops returns the catalogue and supports season filtering."""
    # Full catalogue
    response = client.get("/api/msp/crops")
    assert response.status_code == 200
    data = response.json()
    assert data["dataset_version"] == "2026.12.1"
    assert data["total_crops"] >= 20

    # Season filtered
    filtered = client.get("/api/msp/crops?season=KMS 2026-27")
    assert filtered.status_code == 200
    filtered_data = filtered.json()
    assert filtered_data["total_crops"] > 0
    for crop in filtered_data["crops"]:
        if crop["has_msp"]:
            assert any("KMS 2026-27" in s for s in crop["seasons"])


def test_msp_compare_endpoint():
    """Verify POST /api/msp/compare performs statutory comparison with Official MSP benchmark."""
    payload = {
        "crop_name_or_id": "వరి",
        "variety": "Common",
        "agreed_rate_per_quintal": "2400.00",
        "net_weight_quintals": "9.80",
        "confirmed_season": "KMS 2026-27",
    }
    response = client.post("/api/msp/compare", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["has_official_msp"] is True
    assert data["crop_id"] == "paddy_common"
    assert data["msp_benchmark_rate_per_quintal"] == "2441.00"
    assert data["rate_difference_per_quintal"] == "-41.00"
    assert data["is_below_msp"] is True
    assert "Official MSP benchmark" in data["statutory_disclaimer"]
