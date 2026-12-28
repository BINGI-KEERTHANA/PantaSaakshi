from decimal import Decimal
from enum import Enum
from typing import Optional, List
from pydantic import BaseModel, Field, model_validator


class WeightUnit(str, Enum):
    KG = "kg"
    QUINTAL = "quintal"
    METRIC_TON = "metric_ton"
    BAG = "bag"


class FieldConfidence(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    MISSING = "missing"


class ExtractedField(BaseModel):
    """
    Represents an extracted financial or physical value with confidence metadata.
    Enforces the rule: Missing or uncertain values are NEVER silently replaced with zero.
    """
    raw_text: Optional[str] = Field(None, description="Original text or transcription from receipt/audio")
    confidence: FieldConfidence = Field(..., description="Extraction confidence score")
    needs_confirmation: bool = Field(False, description="Flag indicating farmer must review and confirm")
    notes: Optional[str] = Field(None, description="Explanation if field is low-confidence or ambiguous")


class CalculationRequest(BaseModel):
    """
    Request payload for deterministic financial calculation.
    All financial and weight amounts use Python Decimal.
    Strictly enforces:
    1. Zero silent replacement: If values are uncertain or missing, explicit error is raised.
    2. Farmer confirmation gate: Calculations require explicit confirmation.
    """
    crop_name: str = Field(..., min_length=1, description="Crop name in Telugu or English")
    
    # Gross Weight
    gross_weight: Decimal = Field(..., gt=Decimal("0"), description="Gross weight of produce")
    gross_weight_unit: WeightUnit = Field(WeightUnit.QUINTAL, description="Unit for gross weight")
    
    # Bag unit validation: MUST provide kg_per_bag if unit is bag
    kg_per_bag: Optional[Decimal] = Field(
        None, 
        description="Weight in kg per bag. MANDATORY if gross_weight_unit is 'bag'. Never assumed!"
    )
    
    # Weight Deduction (tare, moisture, dirt, etc.)
    # None is NOT allowed to silently become 0. If there are no deductions, it must be explicitly Decimal("0").
    weight_deduction: Optional[Decimal] = Field(
        None, 
        ge=Decimal("0"), 
        description="Weight deduction. Must be explicitly provided (e.g. 0); never silently defaulted from None."
    )
    weight_deduction_unit: WeightUnit = Field(WeightUnit.KG, description="Unit for weight deduction")
    
    # Agreed Rate / Unit Price
    agreed_rate: Decimal = Field(..., gt=Decimal("0"), description="Agreed price per unit (usually INR per quintal)")
    rate_unit: WeightUnit = Field(WeightUnit.QUINTAL, description="Unit for rate (default: quintal)")
    
    # Additional Charges (labor, hamali, weighing, transport)
    # Must be explicitly provided; None is NOT silently replaced with 0.
    additional_charges: Optional[Decimal] = Field(
        None,
        ge=Decimal("0"),
        description="Monetary deductions (hamali, weighing, commission). Must be explicitly provided."
    )
    
    # Actual Received Payment
    received_payment: Optional[Decimal] = Field(
        None,
        ge=Decimal("0"),
        description="Payment actually received or credited in bank"
    )

    # Farmer Confirmation Gate
    confirmed_by_farmer: bool = Field(
        False, 
        description="Explicit farmer confirmation flag. Authoritative verification requires True."
    )

    @model_validator(mode="after")
    def validate_guardrails(self):
        # Guardrail 1: If unit is 'bag', kg_per_bag MUST be explicitly provided and > 0
        if self.gross_weight_unit == WeightUnit.BAG:
            if self.kg_per_bag is None or self.kg_per_bag <= Decimal("0"):
                raise ValueError(
                    "బస్తాల బరువు (kg per bag) తప్పనిసరిగా నమోదు చేయాలి. "
                    "Bag weight in kg is mandatory when unit is 'bag' and can never be assumed."
                )

        # Guardrail 2: Missing or uncertain values must never be silently zeroed out
        missing_fields: List[str] = []
        if self.weight_deduction is None:
            missing_fields.append("weight_deduction (తూకం కోత)")
        if self.additional_charges is None:
            missing_fields.append("additional_charges (హమాలీ / ఇతర చార్జీలు)")

        if missing_fields:
            raise ValueError(
                f"అస్పష్టమైన వివరాలు ఉన్నాయి: {', '.join(missing_fields)}. "
                "ఇవి సున్నాగా పరిగణించబడవు. దయచేసి రైతు నిర్ధారించిన విలువను (సున్నా అయినా సరే) నమోదు చేయండి. "
                "Missing values cannot be silently assumed as zero; explicit confirmation required."
            )

        return self


class CalculationResponse(BaseModel):
    """
    Deterministic calculation result produced by Python Decimal.
    """
    crop_name: str
    confirmed_by_farmer: bool
    
    # Weights normalized to quintals and kilograms
    gross_weight_quintals: Decimal
    gross_weight_kg: Decimal
    weight_deduction_quintals: Decimal
    weight_deduction_kg: Decimal
    net_weight_quintals: Decimal
    net_weight_kg: Decimal
    
    # Monetary breakdown
    agreed_rate_per_quintal: Decimal
    gross_amount_inr: Decimal
    additional_charges_inr: Decimal
    expected_payment_inr: Decimal
    received_payment_inr: Optional[Decimal] = None
    
    # Discrepancy analysis
    payment_difference_inr: Optional[Decimal] = None
    is_shortfall: bool = False
    is_surplus: bool = False
    is_exact_match: bool = False
    
    # Explanatory verdict
    verdict_telugu: str
    verdict_english: str
    disclaimer: str = (
        "పంటసాక్షి సమాచార మరియు సరిచూసే వేదిక మాత్రమే. ఇది చట్టపరమైన తీర్పు కాదు. "
        "PantaSaakshi is an informational verification tool, not a legal adjudication."
    )
