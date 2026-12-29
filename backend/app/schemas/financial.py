from decimal import Decimal
from enum import Enum
from typing import Optional, List, Dict, Any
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


class TransactionValidationRequest(BaseModel):
    """
    Pre-confirmation validation request.
    Allows inspection of inputs, identifying missing values, unit inconsistencies,
    or deduction anomalies before farmer gives final confirmation.
    """
    crop_name: Optional[str] = Field(None, description="Crop name in Telugu or English")
    gross_weight: Optional[Decimal] = Field(None, description="Gross weight of produce")
    gross_weight_unit: WeightUnit = Field(WeightUnit.QUINTAL, description="Unit for gross weight")
    kg_per_bag: Optional[Decimal] = Field(None, description="Weight in kg per bag if unit is bag")
    weight_deduction: Optional[Decimal] = Field(None, description="Weight deduction (tare, moisture, dirt)")
    weight_deduction_unit: WeightUnit = Field(WeightUnit.KG, description="Unit for weight deduction")
    agreed_rate: Optional[Decimal] = Field(None, description="Agreed rate per unit")
    rate_unit: WeightUnit = Field(WeightUnit.QUINTAL, description="Unit for agreed rate")
    additional_charges: Optional[Decimal] = Field(None, description="Deductions (hamali, weighing, commission)")
    received_payment: Optional[Decimal] = Field(None, description="Actual payment received or credited")
    confirmed_by_farmer: bool = Field(False, description="Farmer confirmation status")
    transaction_date: Optional[str] = Field(None, description="Optional transaction date (YYYY-MM-DD)")


class TransactionValidationResponse(BaseModel):
    """
    Validation outcome detailing readiness for calculation, missing fields,
    validation errors, and guidance warnings.
    """
    is_valid_for_calculation: bool
    confirmed_by_farmer: bool
    missing_fields: List[str] = Field(default_factory=list)
    validation_errors: List[str] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    normalized_preview: Optional[Dict[str, Any]] = None


class CalculationStepBreakdown(BaseModel):
    """
    Transparent mathematical calculation breakdown providing complete auditability
    for farmers and commission agents.
    """
    step_1_gross_weight: str
    step_2_weight_deduction: str
    step_3_net_weight: str
    step_4_agreed_rate: str
    step_5_gross_payable: str
    step_6_additional_charges: str
    step_7_net_expected_payment: str
    step_8_payment_reconciliation: Optional[str] = None


class CalculationRequest(BaseModel):
    """
    Request payload for deterministic financial calculation.
    All financial and weight amounts use Python Decimal.
    Strictly enforces:
    1. Zero silent replacement: If values are uncertain or missing, explicit error is raised.
    2. Farmer confirmation gate: Final payment verification is strictly prevented without explicit farmer confirmation.
    3. Negative values and invalid prices are strictly rejected.
    """
    crop_name: str = Field(..., min_length=1, description="Crop name in Telugu or English")
    
    # Gross Weight
    gross_weight: Decimal = Field(..., gt=Decimal("0"), description="Gross weight of produce (must be > 0)")
    gross_weight_unit: WeightUnit = Field(WeightUnit.QUINTAL, description="Unit for gross weight")
    
    # Bag unit validation: MANDATORY if gross_weight_unit is 'bag'
    kg_per_bag: Optional[Decimal] = Field(
        None, 
        description="Weight in kg per bag. MANDATORY if gross_weight_unit is 'bag'. Never assumed!"
    )
    
    # Weight Deduction (tare, moisture, dirt, etc.)
    # Must be explicitly provided (e.g. Decimal("0")); never silently defaulted from None.
    weight_deduction: Optional[Decimal] = Field(
        None, 
        ge=Decimal("0"), 
        description="Weight deduction. Must be explicitly provided; never silently defaulted from None."
    )
    weight_deduction_unit: WeightUnit = Field(WeightUnit.KG, description="Unit for weight deduction")
    
    # Agreed Rate / Unit Price
    agreed_rate: Decimal = Field(..., gt=Decimal("0"), description="Agreed price per unit (INR per quintal, must be > 0)")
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

    # Farmer Confirmation Gate: Non-negotiable requirement
    confirmed_by_farmer: bool = Field(
        False, 
        description="Explicit farmer confirmation flag. Final verification strictly requires True."
    )

    # Optional transaction metadata
    transaction_date: Optional[str] = Field(None, description="Optional transaction date (YYYY-MM-DD)")

    @model_validator(mode="after")
    def validate_guardrails(self):
        # Guardrail 1: Explicit Farmer Confirmation is mandatory for final calculation
        if not self.confirmed_by_farmer:
            raise ValueError(
                "రైతు ఆమోదం లేకుండా తుది చెల్లింపు లెక్కలు మరియు ధృవీకరణ చేయబడదు. "
                "Final payment verification is strictly prevented without explicit farmer confirmation."
            )

        # Guardrail 2: If unit is 'bag', kg_per_bag MUST be explicitly provided and > 0
        if self.gross_weight_unit == WeightUnit.BAG:
            if self.kg_per_bag is None or self.kg_per_bag <= Decimal("0"):
                raise ValueError(
                    "బస్తాల బరువు (kg per bag) తప్పనిసరిగా నమోదు చేయాలి. "
                    "Bag weight in kg is mandatory when unit is 'bag' and can never be assumed."
                )

        # Guardrail 3: Missing or uncertain values must never be silently zeroed out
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
    Intermediate precision is strictly preserved; only final outputs are rounded.
    """
    crop_name: str
    confirmed_by_farmer: bool = True
    
    # Weights normalized to quintals and kilograms (rounded only at final output)
    gross_weight_quintals: Decimal
    gross_weight_kg: Decimal
    weight_deduction_quintals: Decimal
    weight_deduction_kg: Decimal
    net_weight_quintals: Decimal
    net_weight_kg: Decimal
    
    # Monetary breakdown (rounded only at final output)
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
    verdict_hindi: Optional[str] = None
    
    # Step-by-step transparent calculation breakdown
    steps: Optional[CalculationStepBreakdown] = None
    
    disclaimer: str = (
        "పంటసాక్షి సమాచార మరియు సరిచూసే వేదిక మాత్రమే. ఇది చట్టపరమైన తీర్పు కాదు. "
        "PantaSaakshi is an informational verification tool, not a legal adjudication."
    )
