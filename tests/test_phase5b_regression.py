from decimal import Decimal
from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)


def test_phase5b_e2e_manual_transaction_regression():
    """
    End-to-End Regression Verification for Phase 5B:
    Gross: 10 quintals
    Tare deduction: 20 kg
    Agreed rate: ₹2,400 / quintal
    Additional charges: ₹200
    Received payment: ₹22,500

    Expected outcomes (Python Decimal):
    Net weight: 9.80 quintals (980 kg)
    Gross payable: ₹23,520.00
    Net expected payment: ₹23,320.00
    Payment difference (shortfall): ₹820.00
    """
    # 1. Pre-confirmation validation (unconfirmed)
    val_resp = client.post("/api/transactions/validate", json={
        "crop_name": "వరి (Paddy)",
        "gross_weight": "10",
        "gross_weight_unit": "quintal",
        "weight_deduction": "20",
        "weight_deduction_unit": "kg",
        "agreed_rate": "2400",
        "rate_unit": "quintal",
        "additional_charges": "200",
        "received_payment": "22500",
        "confirmed_by_farmer": False
    })
    assert val_resp.status_code == 200
    val_data = val_resp.json()
    assert val_data["is_valid_for_calculation"] is False  # Guardrail: requires confirmed_by_farmer=True
    assert val_data["confirmed_by_farmer"] is False
    assert len(val_data["missing_fields"]) == 0
    assert len(val_data["validation_errors"]) == 0
    assert any("రైతు తుది నిర్ధారణ పెండింగ్‌లో ఉంది" in w for w in val_data["warnings"])

    # 1b. Pre-confirmation validation (confirmed)
    val_resp_confirmed = client.post("/api/transactions/validate", json={
        "crop_name": "వరి (Paddy)",
        "gross_weight": "10",
        "gross_weight_unit": "quintal",
        "weight_deduction": "20",
        "weight_deduction_unit": "kg",
        "agreed_rate": "2400",
        "rate_unit": "quintal",
        "additional_charges": "200",
        "received_payment": "22500",
        "confirmed_by_farmer": True
    })
    assert val_resp_confirmed.status_code == 200
    assert val_resp_confirmed.json()["is_valid_for_calculation"] is True

    # 2. Rejection without confirmation
    unconfirmed_resp = client.post("/api/transactions/verify", json={
        "crop_name": "వరి (Paddy)",
        "gross_weight": "10",
        "gross_weight_unit": "quintal",
        "weight_deduction": "20",
        "weight_deduction_unit": "kg",
        "agreed_rate": "2400",
        "rate_unit": "quintal",
        "additional_charges": "200",
        "received_payment": "22500",
        "confirmed_by_farmer": False
    })
    assert unconfirmed_resp.status_code == 422
    assert "రైతు ఆమోదం లేకుండా" in str(unconfirmed_resp.json()["detail"])

    # 3. Confirmed final verification
    verify_resp = client.post("/api/transactions/verify", json={
        "crop_name": "వరి (Paddy)",
        "gross_weight": "10",
        "gross_weight_unit": "quintal",
        "weight_deduction": "20",
        "weight_deduction_unit": "kg",
        "agreed_rate": "2400",
        "rate_unit": "quintal",
        "additional_charges": "200",
        "received_payment": "22500",
        "confirmed_by_farmer": True
    })
    assert verify_resp.status_code == 200
    data = verify_resp.json()

    assert Decimal(str(data["gross_weight_quintals"])) == Decimal("10.00")
    assert Decimal(str(data["weight_deduction_quintals"])) == Decimal("0.20")
    assert Decimal(str(data["net_weight_quintals"])) == Decimal("9.80")
    assert Decimal(str(data["gross_amount_inr"])) == Decimal("23520.00")
    assert Decimal(str(data["additional_charges_inr"])) == Decimal("200.00")
    assert Decimal(str(data["expected_payment_inr"])) == Decimal("23320.00")
    assert Decimal(str(data["received_payment_inr"])) == Decimal("22500.00")
    assert Decimal(str(data["payment_difference_inr"])) == Decimal("820.00")
    assert data["is_shortfall"] is True
    assert data["is_exact_match"] is False
    assert data["is_surplus"] is False
    assert "₹820.00" in data["verdict_telugu"]
    assert "₹820.00" in data["verdict_english"]
    assert data["steps"] is not None
    assert "9.80" in data["steps"]["step_3_net_weight"]
    assert "23320.00" in data["steps"]["step_7_net_expected_payment"]


def test_phase5b_msp_paddy_regression():
    """
    MSP Regression Verification:
    Paddy Common KMS 2026-27 benchmark rate: ₹2,441 / quintal
    Agreed mandi rate: ₹2,400 / quintal
    Net weight: 9.80 quintals
    Rate difference: ₹41 / quintal below MSP
    Total value difference: ₹401.80 below MSP benchmark
    Strictly independent from trader payment shortfall of ₹820.00.
    """
    resp = client.post("/api/msp/compare", json={
        "crop_name_or_id": "paddy",
        "variety": "Common",
        "confirmed_season": "KMS 2026-27",
        "agreed_rate_per_quintal": "2400",
        "net_weight_quintals": "9.80"
    })
    assert resp.status_code == 200
    data = resp.json()

    assert data["has_official_msp"] is True
    assert Decimal(str(data["msp_benchmark_rate_per_quintal"])) == Decimal("2441.00")
    assert Decimal(str(data["agreed_rate_per_quintal"])) == Decimal("2400.00")
    assert Decimal(str(data["rate_difference_per_quintal"])) == Decimal("-41.00")
    assert data["is_below_msp"] is True
    assert data["season_status"] == "CURRENTLY_APPLICABLE"
    assert "₹41.00" in data["explanation_telugu"]
    assert "2269182" in data["pib_release_id"]
    assert "Official MSP benchmark" in data["statutory_disclaimer"]
