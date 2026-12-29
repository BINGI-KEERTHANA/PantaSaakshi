import json
from pathlib import Path
from decimal import Decimal
from typing import Optional, List, Dict, Any, Tuple
from ..schemas.msp import (
    MSPCropDetail,
    MSPCatalogueResponse,
    SeasonalMSPDetail,
    MSPComparisonRequest,
    MSPComparisonResponse,
)
from ..services.calculator import quantize_currency

DATASET_PATH = Path(__file__).resolve().parent.parent / "data" / "msp_dataset.json"


class MSPService:
    """
    Service for querying official Government of India Minimum Support Prices (MSP) benchmarks
    and performing independent statutory comparison against agreed transaction rates.
    Never alters private trader debt/credit settlement.
    """
    def __init__(self, data_path: Path = DATASET_PATH):
        self.data_path = data_path
        self._raw_data: Optional[Dict[str, Any]] = None
        self._crops_by_id: Dict[str, Dict[str, Any]] = {}
        self._alias_index: Dict[str, str] = {}
        self._load_dataset()

    def _load_dataset(self):
        if not self.data_path.exists():
            raise FileNotFoundError(f"MSP dataset not found at {self.data_path}")

        with open(self.data_path, "r", encoding="utf-8") as f:
            self._raw_data = json.load(f)

        self._crops_by_id = {}
        self._alias_index = {}

        for crop in self._raw_data.get("crops", []):
            crop_id = crop["crop_id"]
            self._crops_by_id[crop_id] = crop

            # Index canonical names
            self._alias_index[crop_id.lower().strip()] = crop_id
            self._alias_index[crop["canonical_name_en"].lower().strip()] = crop_id
            self._alias_index[crop["canonical_name_te"].lower().strip()] = crop_id

            # Index multilingual aliases
            for lang, aliases in crop.get("aliases", {}).items():
                for alias in aliases:
                    cleaned = alias.lower().strip()
                    if cleaned not in self._alias_index:
                        self._alias_index[cleaned] = crop_id

    def get_catalogue(self, season_filter: Optional[str] = None) -> MSPCatalogueResponse:
        """Returns catalogue of all crops and their official MSP benchmarks."""
        crops_list: List[MSPCropDetail] = []

        for crop in self._raw_data.get("crops", []):
            seasons_dict: Dict[str, SeasonalMSPDetail] = {}
            for s_name, s_data in crop.get("seasons", {}).items():
                if season_filter and season_filter.lower() not in s_name.lower():
                    continue
                seasons_dict[s_name] = SeasonalMSPDetail(
                    status=s_data["status"],
                    effective_start=s_data["effective_start"],
                    effective_end=s_data["effective_end"],
                    msp_inr_per_quintal=Decimal(s_data["msp_inr_per_quintal"]),
                    source_url=s_data["source_url"],
                    pib_release_id=s_data["pib_release_id"],
                    publication_date=s_data.get("publication_date"),
                )

            # If filtering by season and crop has no matching season, skip unless it's non-MSP
            if season_filter and not seasons_dict and crop.get("has_msp"):
                continue

            crops_list.append(
                MSPCropDetail(
                    crop_id=crop["crop_id"],
                    canonical_name_en=crop["canonical_name_en"],
                    canonical_name_te=crop["canonical_name_te"],
                    variety=crop.get("variety"),
                    commodity_group=crop.get("commodity_group", "General"),
                    has_msp=crop.get("has_msp", False),
                    seasons=seasons_dict,
                    aliases=crop.get("aliases", {}),
                    notes=crop.get("notes"),
                )
            )

        meta = self._raw_data.get("metadata", {})
        return MSPCatalogueResponse(
            dataset_version=meta.get("dataset_version", "2026.12"),
            last_verified_date=meta.get("last_verified_date", "2026-12-28"),
            authority=meta.get("authority", "Commission for Agricultural Costs & Prices (CACP)"),
            total_crops=len(crops_list),
            crops=crops_list,
        )

    def resolve_crop(self, query: str, variety: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """
        Resolves a crop query string (in Telugu, English, Hindi, etc.) to a canonical crop entry.
        Supports variety differentiation (e.g. 'Paddy' with variety='Grade A' -> 'paddy_grade_a').
        """
        if not query or not query.strip():
            return None

        cleaned = query.lower().strip()

        # Handle variety override if specified
        if variety and variety.strip():
            v_clean = variety.lower().strip()
            if "grade a" in v_clean or "grade 'a'" in v_clean or "గ్రేడ్ ఎ" in v_clean:
                if "paddy" in cleaned or "వరి" in cleaned or "వడ్లు" in cleaned or "dhan" in cleaned:
                    return self._crops_by_id.get("paddy_grade_a")
            if "maldandi" in v_clean or "మాల్దండి" in v_clean:
                if "jowar" in cleaned or "జొన్న" in cleaned:
                    return self._crops_by_id.get("jowar_maldandi")
            if "long" in v_clean or "పొడవు" in v_clean:
                if "cotton" in cleaned or "పత్తి" in cleaned:
                    return self._crops_by_id.get("cotton_long_staple")

        # Direct alias match
        if cleaned in self._alias_index:
            target_id = self._alias_index[cleaned]
            return self._crops_by_id.get(target_id)

        # Partial token match
        for alias, crop_id in self._alias_index.items():
            if alias in cleaned or cleaned in alias:
                return self._crops_by_id.get(crop_id)

        return None

    def resolve_season(
        self,
        crop: Dict[str, Any],
        transaction_date: Optional[str] = None,
        confirmed_season: Optional[str] = None,
    ) -> Tuple[Optional[str], Optional[Dict[str, Any]]]:
        """
        Selects the appropriate marketing season based on:
        1. Confirmed season if explicitly chosen by farmer.
        2. Transaction date matching the season's effective period.
        3. Default to CURRENTLY_APPLICABLE season.
        Never silently substitutes an ANNOUNCED_FUTURE season.
        """
        seasons: Dict[str, Dict[str, Any]] = crop.get("seasons", {})
        if not seasons:
            return None, None

        # 1. Farmer-confirmed season
        if confirmed_season and confirmed_season.strip():
            c_season = confirmed_season.strip()
            for s_name, s_data in seasons.items():
                if c_season.lower() in s_name.lower():
                    return s_name, s_data
            # If user explicitly requested an unknown season, do NOT invent!
            return None, None

        # 2. Transaction date resolution (format: YYYY-MM-DD)
        if transaction_date and len(transaction_date) == 10:
            for s_name, s_data in seasons.items():
                start = s_data.get("effective_start", "")
                end = s_data.get("effective_end", "")
                if start and end and start <= transaction_date <= end:
                    return s_name, s_data

        # 3. Default to currently applicable season
        for s_name, s_data in seasons.items():
            if s_data.get("status") == "CURRENTLY_APPLICABLE":
                return s_name, s_data

        # Fallback to first season if none specifically marked
        first_key = next(iter(seasons.keys()))
        return first_key, seasons[first_key]

    def compare_with_msp(self, req: MSPComparisonRequest) -> MSPComparisonResponse:
        """
        Compares agreed transaction rate against the Official MSP benchmark.
        Decoupled from private trader calculations.
        """
        crop = self.resolve_crop(req.crop_name_or_id, req.variety)
        gross_agreed = quantize_currency(req.net_weight_quintals * req.agreed_rate_per_quintal)

        # 1. Non-MSP or Unknown Crop Handling
        if crop is None or not crop.get("has_msp", False):
            crop_id = crop["crop_id"] if crop else "unknown_crop"
            crop_en = crop["canonical_name_en"] if crop else req.crop_name_or_id
            crop_te = crop["canonical_name_te"] if crop else req.crop_name_or_id

            return MSPComparisonResponse(
                crop_id=crop_id,
                crop_name_en=crop_en,
                crop_name_te=crop_te,
                variety=req.variety or (crop.get("variety") if crop else None),
                has_official_msp=False,
                agreed_rate_per_quintal=quantize_currency(req.agreed_rate_per_quintal),
                gross_agreed_value_inr=gross_agreed,
                explanation_telugu=(
                    f"'{crop_te}' పంటకు కేంద్ర ప్రభుత్వం అధికారిక కనీస మద్దతు ధర (MSP) నిర్ణయించలేదు. "
                    "ఈ పంటకు మార్కెట్ వేలం లేదా ప్రైవేట్ వ్యాపారి ఒప్పందం ఆధారంగా ధర నిర్ణయించబడుతుంది."
                ),
                explanation_english=(
                    f"Crop '{crop_en}' is not covered under the Government of India Minimum Support Price (MSP) regime. "
                    "Prices are determined purely through open market trade and APMC mandi auctions."
                ),
                explanation_hindi=(
                    f"फसल '{crop_en}' न्यूनतम समर्थन मूल्य (MSP) व्यवस्था के अंतर्गत नहीं आती है। "
                    "इसके मूल्य खुले बाजार और APMC नीलामी द्वारा निर्धारित होते हैं।"
                ),
            )

        # 2. Resolve Season
        season_name, season_data = self.resolve_season(
            crop, req.transaction_date, req.confirmed_season
        )

        if not season_name or not season_data:
            return MSPComparisonResponse(
                crop_id=crop["crop_id"],
                crop_name_en=crop["canonical_name_en"],
                crop_name_te=crop["canonical_name_te"],
                variety=req.variety or crop.get("variety"),
                has_official_msp=False,
                agreed_rate_per_quintal=quantize_currency(req.agreed_rate_per_quintal),
                gross_agreed_value_inr=gross_agreed,
                explanation_telugu="ఎంచుకున్న కాలానికి/సీజన్‌కు అధికారిక MSP రేటు అందుబాటులో లేదు. కల్పిత విలువలు అందించబడవు.",
                explanation_english="No official MSP benchmark found for the requested season/date. Missing values are never invented.",
                explanation_hindi="अनुरोधित सत्र/तारीख के लिए कोई आधिकारिक MSP दर उपलब्ध नहीं है। अनुपलब्ध मान कभी कल्पित नहीं किए जाते हैं।",
            )

        msp_rate = Decimal(season_data["msp_inr_per_quintal"])
        status = season_data.get("status", "CURRENTLY_APPLICABLE")
        pib_url = season_data.get("source_url")
        pib_id = season_data.get("pib_release_id")
        pib_pub_date = season_data.get("publication_date")

        rate_diff = req.agreed_rate_per_quintal - msp_rate
        is_above = rate_diff > Decimal("0")
        is_below = rate_diff < Decimal("0")
        is_at = rate_diff == Decimal("0")

        gross_msp = quantize_currency(req.net_weight_quintals * msp_rate)
        val_diff = gross_agreed - gross_msp

        diff_abs = abs(rate_diff)
        diff_str = f"₹{quantize_currency(diff_abs)}"

        if is_below:
            explanation_te = (
                f"ఒప్పుకున్న ధర (₹{quantize_currency(req.agreed_rate_per_quintal)}) అధికారిక MSP బెంచ్‌మార్క్ "
                f"(₹{quantize_currency(msp_rate)} - {season_name}) కంటే క్వింటాలుకు {diff_str} తక్కువగా ఉంది. "
                "గమనిక: ఇది వ్యాపారి ఒప్పంద బకాయి లెక్కను మార్చదు; ఇది కేవలం ప్రభుత్వ మద్దతు ధరతో పోలిక మాత్రమే."
            )
            explanation_en = (
                f"Agreed rate (₹{quantize_currency(req.agreed_rate_per_quintal)}) is {diff_str}/quintal below the "
                f"Official MSP benchmark (₹{quantize_currency(msp_rate)} for {season_name}). "
                "Note: This statutory benchmark comparison does not alter the contractual amount owed by the private trader."
            )
            explanation_hi = (
                f"तय दर (₹{quantize_currency(req.agreed_rate_per_quintal)}) आधिकारिक MSP बेंचमार्क "
                f"(₹{quantize_currency(msp_rate)} - {season_name}) से प्रति क्विंटल {diff_str} कम है। "
                "नोट: यह तुलना व्यापारी के साथ निजी लेन-देन बकाया राशि को प्रभावित नहीं करती है।"
            )
        elif is_above:
            explanation_te = (
                f"ఒప్పుకున్న ధర (₹{quantize_currency(req.agreed_rate_per_quintal)}) అధికారిక MSP బెంచ్‌మార్క్ "
                f"(₹{quantize_currency(msp_rate)} - {season_name}) కంటే క్వింటాలుకు {diff_str} ఎక్కువగా ఉంది."
            )
            explanation_en = (
                f"Agreed rate (₹{quantize_currency(req.agreed_rate_per_quintal)}) is {diff_str}/quintal above the "
                f"Official MSP benchmark (₹{quantize_currency(msp_rate)} for {season_name})."
            )
            explanation_hi = (
                f"तय दर (₹{quantize_currency(req.agreed_rate_per_quintal)}) आधिकारिक MSP बेंचमार्क "
                f"(₹{quantize_currency(msp_rate)} - {season_name}) से प्रति क्विंटल {diff_str} अधिक है।"
            )
        else:
            explanation_te = (
                f"ఒప్పుకున్న ధర సరిగ్గా అధికారిక MSP బెంచ్‌మార్క్ (₹{quantize_currency(msp_rate)} - {season_name}) కు సమానంగా ఉంది."
            )
            explanation_en = (
                f"Agreed rate exactly matches the Official MSP benchmark (₹{quantize_currency(msp_rate)} for {season_name})."
            )
            explanation_hi = (
                f"तय दर आधिकारिक MSP बेंचमार्क (₹{quantize_currency(msp_rate)} - {season_name}) के बिल्कुल बराबर है।"
            )

        return MSPComparisonResponse(
            crop_id=crop["crop_id"],
            crop_name_en=crop["canonical_name_en"],
            crop_name_te=crop["canonical_name_te"],
            variety=req.variety or crop.get("variety"),
            has_official_msp=True,
            resolved_season=season_name,
            season_status=status,
            msp_benchmark_rate_per_quintal=quantize_currency(msp_rate),
            agreed_rate_per_quintal=quantize_currency(req.agreed_rate_per_quintal),
            rate_difference_per_quintal=quantize_currency(rate_diff),
            is_above_msp=is_above,
            is_at_msp=is_at,
            is_below_msp=is_below,
            gross_msp_benchmark_value_inr=gross_msp,
            gross_agreed_value_inr=gross_agreed,
            value_difference_inr=quantize_currency(val_diff),
            explanation_telugu=explanation_te,
            explanation_english=explanation_en,
            explanation_hindi=explanation_hi,
            source_url=pib_url,
            pib_release_id=pib_id,
            publication_date=pib_pub_date,
        )


# Global singleton instance
msp_service = MSPService()
