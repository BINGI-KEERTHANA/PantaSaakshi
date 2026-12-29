from decimal import Decimal
from typing import Optional, List, Dict
from pydantic import BaseModel, Field


class SeasonalMSPDetail(BaseModel):
    status: str = Field(..., description="CURRENTLY_APPLICABLE | ANNOUNCED_FUTURE | HISTORICAL")
    effective_start: str
    effective_end: str
    msp_inr_per_quintal: Decimal
    source_url: str
    pib_release_id: str
    publication_date: Optional[str] = Field(None, description="Official PIB publication date (YYYY-MM-DD)")


class MSPCropDetail(BaseModel):
    crop_id: str
    canonical_name_en: str
    canonical_name_te: str
    variety: Optional[str] = None
    commodity_group: str
    has_msp: bool
    seasons: Dict[str, SeasonalMSPDetail] = Field(default_factory=dict)
    aliases: Dict[str, List[str]] = Field(default_factory=dict)
    notes: Optional[str] = None


class MSPCatalogueResponse(BaseModel):
    dataset_version: str
    last_verified_date: str
    authority: str
    total_crops: int
    crops: List[MSPCropDetail]


class MSPComparisonRequest(BaseModel):
    """
    Request to compare agreed transaction price against the Official MSP benchmark.
    Strictly separate from private trader debt/credit calculations.
    """
    crop_name_or_id: str = Field(..., min_length=1, description="Crop name, alias, or ID (e.g. 'Paddy', 'వరి', 'Cotton')")
    net_weight_quintals: Decimal = Field(..., gt=Decimal("0"), description="Net weight of produce in quintals")
    agreed_rate_per_quintal: Decimal = Field(..., gt=Decimal("0"), description="Agreed unit rate in INR per quintal")
    variety: Optional[str] = Field(None, description="Optional crop variety (e.g. 'Common', 'Grade A')")
    transaction_date: Optional[str] = Field(None, description="Transaction date (YYYY-MM-DD) to resolve marketing season")
    confirmed_season: Optional[str] = Field(None, description="Explicitly confirmed marketing season if chosen by farmer")


class MSPComparisonResponse(BaseModel):
    """
    Statutory benchmark comparison outcome.
    Uses 'Official MSP benchmark' terminology.
    Never alters or conflates trader settlement calculations.
    """
    crop_id: str
    crop_name_en: str
    crop_name_te: str
    variety: Optional[str] = None
    has_official_msp: bool
    resolved_season: Optional[str] = None
    season_status: Optional[str] = None  # CURRENTLY_APPLICABLE | ANNOUNCED_FUTURE | HISTORICAL
    msp_benchmark_rate_per_quintal: Optional[Decimal] = None
    agreed_rate_per_quintal: Decimal
    rate_difference_per_quintal: Optional[Decimal] = None  # agreed_rate - msp_rate (negative if below MSP)
    is_above_msp: Optional[bool] = None
    is_at_msp: Optional[bool] = None
    is_below_msp: Optional[bool] = None
    gross_msp_benchmark_value_inr: Optional[Decimal] = None  # net_weight_quintals * msp_rate
    gross_agreed_value_inr: Decimal                         # net_weight_quintals * agreed_rate
    value_difference_inr: Optional[Decimal] = None          # gross_agreed - gross_msp
    explanation_telugu: str
    explanation_english: str
    explanation_hindi: Optional[str] = None
    source_url: Optional[str] = None
    pib_release_id: Optional[str] = None
    publication_date: Optional[str] = Field(None, description="Official PIB release publication date")
    statutory_disclaimer: str = (
        "అధికారిక కనీస మద్దతు ధర (Official MSP benchmark) అనేది ప్రభుత్వ కొనుగోలు సూచిక మాత్రమే. "
        "ఇది ప్రతి ప్రైవేట్ వ్యాపారి తప్పనిసరిగా చెల్లించాల్సిన చట్టబద్ధమైన గ్యారంటీ ధర కాదు. "
        "Official MSP benchmark is a statutory procurement indicator, not a guaranteed minimum amount owed by every private trader."
    )
