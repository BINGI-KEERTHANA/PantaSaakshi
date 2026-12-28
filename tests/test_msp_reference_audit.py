import json
from pathlib import Path
from decimal import Decimal
import pytest
from backend.app.services.msp_service import msp_service
from backend.app.schemas.msp import MSPComparisonRequest

FIXTURE_PATH = Path(__file__).resolve().parent / "fixtures" / "official_pib_msp_reference.json"


@pytest.fixture(scope="module")
def pib_reference():
    with open(FIXTURE_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def test_audit_all_34_official_pib_msp_records(pib_reference):
    """
    REGRESSION AUDIT:
    Directly audits every official Government of India MSP record in the reference fixture (34 records)
    against the active dataset and msp_service.
    Guarantees exact Decimal matching, correct season, status, PRID, publication date, and source URL.
    """
    records = pib_reference["official_msp_records"]
    assert len(records) == 34, f"Expected 34 official records, got {len(records)}"

    catalogue = msp_service.get_catalogue()
    crops_by_id = {c.crop_id: c for c in catalogue.crops}

    for rec in records:
        crop_id = rec["crop_id"]
        season = rec["season"]
        expected_rate = Decimal(rec["msp_inr_per_quintal"])
        expected_prid = rec["pib_release_id"]
        expected_status = rec["status"]
        expected_pub_date = rec["publication_date"]

        assert crop_id in crops_by_id, f"Crop '{crop_id}' missing from dataset"
        crop = crops_by_id[crop_id]
        assert crop.has_msp is True, f"Crop '{crop_id}' should have has_msp=True"
        assert season in crop.seasons, f"Season '{season}' missing for crop '{crop_id}'"

        s_data = crop.seasons[season]
        assert s_data.msp_inr_per_quintal == expected_rate, (
            f"Discrepancy for {crop_id} ({season}): "
            f"expected ₹{expected_rate}, got ₹{s_data.msp_inr_per_quintal}"
        )
        assert s_data.pib_release_id == expected_prid
        assert s_data.status == expected_status
        assert s_data.publication_date == expected_pub_date
        assert f"PRID={expected_prid}" in s_data.source_url


def test_audit_discrepancy_correction_targets():
    """
    Explicit regression test for the 4 corrected KMS 2026-27 values from PIB PRID 2269182:
    - Jowar Hybrid: ₹4,023.00/quintal
    - Cotton Long Staple: ₹8,667.00/quintal
    - Tur/Arhar: ₹8,450.00/quintal
    - Groundnut-in-shell: ₹7,517.00/quintal
    """
    targets = [
        ("jowar_hybrid", "Jowar (Hybrid)", "4023.00"),
        ("cotton_long_staple", "Cotton (Long Staple)", "8667.00"),
        ("tur_arhar", "Tur / Arhar", "8450.00"),
        ("groundnut", "Groundnut-in-shell", "7517.00"),
    ]

    for crop_id, canonical_name, expected_str in targets:
        cmp_res = msp_service.compare_with_msp(
            MSPComparisonRequest(
                crop_name_or_id=crop_id,
                agreed_rate_per_quintal=Decimal(expected_str),
                net_weight_quintals=Decimal("10.00"),
                confirmed_season="KMS 2026-27",
            )
        )
        assert cmp_res.has_official_msp is True
        assert cmp_res.crop_id == crop_id
        assert cmp_res.resolved_season == "KMS 2026-27"
        assert cmp_res.msp_benchmark_rate_per_quintal == Decimal(expected_str)
        assert cmp_res.is_at_msp is True
        assert cmp_res.pib_release_id == "2269182"
        assert cmp_res.publication_date == "2026-06-05"


def test_audit_non_msp_crops_not_invented(pib_reference):
    """Verify non-MSP crops (Red Chili, Turmeric) remain uninvented and have has_msp=False."""
    for non_msp in pib_reference["non_msp_records"]:
        crop_id = non_msp["crop_id"]
        cmp_res = msp_service.compare_with_msp(
            MSPComparisonRequest(
                crop_name_or_id=crop_id,
                agreed_rate_per_quintal=Decimal("15000.00"),
                net_weight_quintals=Decimal("5.00"),
            )
        )
        assert cmp_res.has_official_msp is False
        assert cmp_res.msp_benchmark_rate_per_quintal is None


def test_dataset_version_and_metadata():
    """Verify dataset version is updated to 2026.12.1 and last verified date is December 28, 2026."""
    cat = msp_service.get_catalogue()
    assert cat.dataset_version == "2026.12.1"
    assert cat.last_verified_date == "2026-12-28"
