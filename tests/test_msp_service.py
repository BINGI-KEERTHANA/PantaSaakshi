from decimal import Decimal
import pytest
from backend.app.schemas.msp import MSPComparisonRequest
from backend.app.schemas.financial import CalculationRequest, WeightUnit
from backend.app.services.msp_service import msp_service
from backend.app.services.calculator import calculate_payment


def test_msp_catalogue_metadata_and_crops():
    """Verify official MSP dataset version, verification date, and official PIB sources."""
    cat = msp_service.get_catalogue()
    assert cat.dataset_version == "2026.12.1"
    assert cat.last_verified_date == "2026-12-28"
    assert cat.total_crops >= 20

    # Verify Paddy Common exists with KMS 2026-27 rate
    paddy = next((c for c in cat.crops if c.crop_id == "paddy_common"), None)
    assert paddy is not None
    assert paddy.has_msp is True
    assert "KMS 2026-27" in paddy.seasons
    kms = paddy.seasons["KMS 2026-27"]
    assert kms.msp_inr_per_quintal == Decimal("2441.00")
    assert kms.status == "CURRENTLY_APPLICABLE"
    assert kms.pib_release_id == "2269182"
    assert "pib.gov.in" in kms.source_url


def test_paddy_regression_benchmark_and_independent_shortfall():
    """
    MANDATORY REGRESSION TEST:
    1. Paddy Common 2026-27 MSP = ₹2,441/quintal (KMS 2026-27, PIB PRID 2269182).
    2. Agreed price ₹2,400/quintal = ₹41.00 below Official MSP benchmark.
    3. Private trader payment shortfall remains independently calculated as ₹820.00.
    """
    # Part A: MSP Statutory Benchmark Comparison
    cmp_req = MSPComparisonRequest(
        crop_name_or_id="వరి (Paddy)",
        variety="Common",
        agreed_rate_per_quintal=Decimal("2400.00"),
        net_weight_quintals=Decimal("9.80"),
        confirmed_season="KMS 2026-27",
    )
    cmp_res = msp_service.compare_with_msp(cmp_req)

    assert cmp_res.has_official_msp is True
    assert cmp_res.crop_id == "paddy_common"
    assert cmp_res.resolved_season == "KMS 2026-27"
    assert cmp_res.season_status == "CURRENTLY_APPLICABLE"
    assert cmp_res.msp_benchmark_rate_per_quintal == Decimal("2441.00")
    assert cmp_res.agreed_rate_per_quintal == Decimal("2400.00")
    assert cmp_res.rate_difference_per_quintal == Decimal("-41.00")
    assert cmp_res.is_below_msp is True
    assert cmp_res.is_above_msp is False
    assert cmp_res.is_at_msp is False
    assert cmp_res.pib_release_id == "2269182"
    assert "₹41.00" in cmp_res.explanation_english
    assert "Official MSP benchmark" in cmp_res.explanation_english
    assert "does not alter the contractual amount owed by the private trader" in cmp_res.explanation_english

    # Part B: Independent Private Trader Settlement Calculation
    calc_req = CalculationRequest(
        crop_name="వరి (Paddy)",
        gross_weight=Decimal("10.00"),
        gross_weight_unit=WeightUnit.QUINTAL,
        weight_deduction=Decimal("20.00"),
        weight_deduction_unit=WeightUnit.KG,
        agreed_rate=Decimal("2400.00"),
        rate_unit=WeightUnit.QUINTAL,
        additional_charges=Decimal("200.00"),
        received_payment=Decimal("22500.00"),
        confirmed_by_farmer=True,
    )
    calc_res = calculate_payment(calc_req)

    assert calc_res.expected_payment_inr == Decimal("23320.00")
    assert calc_res.received_payment_inr == Decimal("22500.00")
    assert calc_res.payment_difference_inr == Decimal("820.00")
    assert calc_res.is_shortfall is True


def test_temporal_resolution_current_vs_announced_future():
    """
    Verify temporal resolution logic:
    On December 28, 2026:
    - Wheat with transaction date 2026-12-28 resolves to RMS 2026-27 (₹2,585/qtl, CURRENTLY_APPLICABLE).
    - Wheat with explicit confirmed season 'RMS 2027-28' resolves to RMS 2027-28 (₹2,610/qtl, ANNOUNCED_FUTURE).
    - Never silently substitute RMS 2027-28 when transaction occurs in 2026.
    """
    # 1. Date in 2026 -> RMS 2026-27
    cmp_2026 = msp_service.compare_with_msp(
        MSPComparisonRequest(
            crop_name_or_id="Wheat",
            agreed_rate_per_quintal=Decimal("2500.00"),
            net_weight_quintals=Decimal("10.00"),
            transaction_date="2026-12-28",
        )
    )
    assert cmp_2026.resolved_season == "RMS 2026-27"
    assert cmp_2026.season_status == "CURRENTLY_APPLICABLE"
    assert cmp_2026.msp_benchmark_rate_per_quintal == Decimal("2585.00")

    # 2. Explicit future season -> RMS 2027-28
    cmp_future = msp_service.compare_with_msp(
        MSPComparisonRequest(
            crop_name_or_id="Wheat",
            agreed_rate_per_quintal=Decimal("2650.00"),
            net_weight_quintals=Decimal("10.00"),
            confirmed_season="RMS 2027-28",
        )
    )
    assert cmp_future.resolved_season == "RMS 2027-28"
    assert cmp_future.season_status == "ANNOUNCED_FUTURE"
    assert cmp_future.msp_benchmark_rate_per_quintal == Decimal("2610.00")
    assert cmp_future.is_above_msp is True
    assert cmp_future.rate_difference_per_quintal == Decimal("40.00")


def test_copra_and_jute_official_rates():
    """Verify Raw Jute (PRID 2232109) and Copra (PRID 2347450) rates."""
    # Raw Jute 2026-27: ₹5,925/qtl
    cmp_jute = msp_service.compare_with_msp(
        MSPComparisonRequest(
            crop_name_or_id="Raw Jute",
            agreed_rate_per_quintal=Decimal("5925.00"),
            net_weight_quintals=Decimal("5.00"),
            transaction_date="2026-12-28",
        )
    )
    assert cmp_jute.has_official_msp is True
    assert cmp_jute.msp_benchmark_rate_per_quintal == Decimal("5925.00")
    assert cmp_jute.is_at_msp is True
    assert cmp_jute.pib_release_id == "2232109"

    # Copra Milling 2026: ₹12,027/qtl (CURRENTLY_APPLICABLE)
    cmp_copra_2026 = msp_service.compare_with_msp(
        MSPComparisonRequest(
            crop_name_or_id="Copra",
            variety="Milling",
            agreed_rate_per_quintal=Decimal("12000.00"),
            net_weight_quintals=Decimal("2.00"),
            transaction_date="2026-12-28",
        )
    )
    assert cmp_copra_2026.resolved_season == "Season 2026"
    assert cmp_copra_2026.msp_benchmark_rate_per_quintal == Decimal("12027.00")
    assert cmp_copra_2026.pib_release_id == "2347450"


def test_non_msp_and_unknown_crops_never_invent_values():
    """
    Non-mandated crops (Red Chili, Turmeric) and unknown crops must NEVER
    have synthetic or invented MSP values.
    """
    # 1. Red Chili (మిర్చి) - Registered as non-MSP
    cmp_chili = msp_service.compare_with_msp(
        MSPComparisonRequest(
            crop_name_or_id="మిర్చి (Chili)",
            agreed_rate_per_quintal=Decimal("18000.00"),
            net_weight_quintals=Decimal("10.00"),
        )
    )
    assert cmp_chili.has_official_msp is False
    assert cmp_chili.msp_benchmark_rate_per_quintal is None
    assert cmp_chili.rate_difference_per_quintal is None
    assert "కేంద్ర ప్రభుత్వం అధికారిక కనీస మద్దతు ధర (MSP) నిర్ణయించలేదు" in cmp_chili.explanation_telugu
    assert "not covered under the Government of India Minimum Support Price" in cmp_chili.explanation_english

    # 2. Turmeric (పసుపు) - Registered as non-MSP
    cmp_turmeric = msp_service.compare_with_msp(
        MSPComparisonRequest(
            crop_name_or_id="Turmeric",
            agreed_rate_per_quintal=Decimal("12500.00"),
            net_weight_quintals=Decimal("5.00"),
        )
    )
    assert cmp_turmeric.has_official_msp is False
    assert cmp_turmeric.msp_benchmark_rate_per_quintal is None

    # 3. Completely Unknown Crop
    cmp_unknown = msp_service.compare_with_msp(
        MSPComparisonRequest(
            crop_name_or_id="DragonFruitSpecial",
            agreed_rate_per_quintal=Decimal("5000.00"),
            net_weight_quintals=Decimal("1.00"),
        )
    )
    assert cmp_unknown.has_official_msp is False
    assert cmp_unknown.msp_benchmark_rate_per_quintal is None

    # 4. Valid Crop with Non-existent Season requested
    cmp_bad_season = msp_service.compare_with_msp(
        MSPComparisonRequest(
            crop_name_or_id="paddy_common",
            agreed_rate_per_quintal=Decimal("2400.00"),
            net_weight_quintals=Decimal("10.00"),
            confirmed_season="KMS 2010-11 Fantasy Season",
        )
    )
    assert cmp_bad_season.has_official_msp is False
    assert cmp_bad_season.msp_benchmark_rate_per_quintal is None
    assert "కల్పిత విలువలు అందించబడవు" in cmp_bad_season.explanation_telugu


def test_multilingual_alias_resolution():
    """Verify crop resolution via Telugu, Hindi, and English names."""
    # Telugu: వడ్లు -> paddy_common
    crop_vadlu = msp_service.resolve_crop("వడ్లు")
    assert crop_vadlu is not None
    assert crop_vadlu["crop_id"] == "paddy_common"

    # Telugu: పత్తి -> cotton_medium_staple
    crop_patti = msp_service.resolve_crop("పత్తి")
    assert crop_patti is not None
    assert crop_patti["crop_id"] == "cotton_medium_staple"

    # Telugu: కందులు -> tur_arhar
    crop_kandulu = msp_service.resolve_crop("కందులు")
    assert crop_kandulu is not None
    assert crop_kandulu["crop_id"] == "tur_arhar"

    # Hindi: गेहूं -> wheat
    crop_gehun = msp_service.resolve_crop("गेहूं")
    assert crop_gehun is not None
    assert crop_gehun["crop_id"] == "wheat"

    # Hindi: चना -> gram
    crop_chana = msp_service.resolve_crop("चना")
    assert crop_chana is not None
    assert crop_chana["crop_id"] == "gram_chana"

    # Variety resolution: Paddy with Grade A
    paddy_grade_a = msp_service.resolve_crop("వరి", variety="Grade A")
    assert paddy_grade_a is not None
    assert paddy_grade_a["crop_id"] == "paddy_grade_a"
