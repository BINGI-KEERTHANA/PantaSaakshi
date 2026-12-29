import re
from typing import Dict, List, Tuple, Optional
from pydantic import BaseModel, Field
from ..core.languages import LANGUAGE_REGISTRY, DEFAULT_LANGUAGE_CODE


class DetectedLanguageResult(BaseModel):
    detected_code: str = Field(..., description="ISO language code detected")
    english_name: str = Field(..., description="English name of detected language")
    native_name: str = Field(..., description="Native name of detected language")
    confidence: str = Field(..., description="'high', 'medium', or 'fallback'")
    detection_method: str = Field(..., description="'script_analysis', 'transliteration_keywords', or 'default_fallback'")
    is_transliterated: bool = Field(False, description="True if query was written in Roman/Latin script")


# Unicode Block Regexes for Indian Scripts
SCRIPT_PATTERNS = [
    ("te", re.compile(r"[\u0C00-\u0C7F]")),  # Telugu
    ("ta", re.compile(r"[\u0B80-\u0BFF]")),  # Tamil
    ("kn", re.compile(r"[\u0C80-\u0CFF]")),  # Kannada
    ("ml", re.compile(r"[\u0D00-\u0D7F]")),  # Malayalam
    ("gu", re.compile(r"[\u0A80-\u0AFF]")),  # Gujarati
    ("pa", re.compile(r"[\u0A00-\u0A7F]")),  # Gurmukhi (Punjabi)
    ("or", re.compile(r"[\u0B00-\u0B7F]")),  # Odia
    ("bn", re.compile(r"[\u0980-\u09FF]")),  # Bengali / Assamese
    ("hi", re.compile(r"[\u0900-\u097F]")),  # Devanagari (Hindi / Marathi)
    ("ur", re.compile(r"[\u0600-\u06FF]")),  # Perso-Arabic (Urdu)
]

# Characteristic Marathi lexical patterns within Devanagari (strictly Marathi-exclusive markers)
MARATHI_WORDS = {
    "आहे", "नाहीत", "नाही", "माझे", "मिळेल", "शेतकरी",
    "कापसाचे", "झाले", "येणे", "करावे", "करायचे", "पाहिजे"
}

# Transliteration / Romanized Keyword Dictionaries
TRANSLITERATION_LEXICONS: Dict[str, List[str]] = {
    "te": [
        "naku", "naaku", "entha", "ravali", "chesaru", "patti", "vari", "basta", 
        "vachindi", "rupailu", "panta", "baki", "kinda", "ammamu", "ammakam",
        "chesindi", "ivvali", "ammite", "hamali"
    ],
    "hi": [
        "mujhe", "kitna", "milega", "paisa", "kisan", "bhav", "mandi", "aaya", 
        "kata", "kya", "hai", "rupaye", "mera", "baki", "nahi", "diya", "daam"
    ],
    "ta": [
        "enakku", "evvalavu", "varum", "kedaikkum", "kilo", "nellu", "rooba", 
        "panam", "kuduthanga", "mudiyum", "vilai"
    ],
    "kn": [
        "nanage", "eshtu", "barutte", "bele", "roopayi", "kottiddare", "halla", 
        "bhatta", "raitha"
    ],
    "ml": [
        "enikku", "ethra", "kittum", "nel", "roopa", "paisa", "kitti", "vilavu"
    ],
    "mr": [
        "mala", "kiti", "yeil", "milel", "ahe", "kapas", "bhav", "sheti", "rupaye"
    ],
    "bn": [
        "aamake", "amake", "koto", "pabo", "taka", "dhan", "koto", "asche"
    ],
    "gu": [
        "mane", "ketla", "malshe", "rupya", "kapas", "khedut", "bhav"
    ],
    "pa": [
        "mainu", "kinna", "milna", "kisan", "mandi", "paisa", "kanak"
    ],
}


def detect_question_language(
    text: str,
    ui_language: Optional[str] = None
) -> DetectedLanguageResult:
    """
    Detects the language of a farmer's question independently of the UI language toggle.
    Supports:
    1. Native Indic Scripts (Telugu, Devanagari, Tamil, Kannada, Malayalam, etc.)
    2. Transliterated / Romanized code-mixed farmer speech (e.g. Telugish, Hinglish, Tanglish)
    3. Pure English queries
    4. Selected UI language as the ambiguous-language fallback, with Telugu as the default.
    """
    # Determine fallback target: UI language if valid in registry, else Telugu
    fallback_code = DEFAULT_LANGUAGE_CODE
    if ui_language and ui_language in LANGUAGE_REGISTRY:
        fallback_code = ui_language

    fallback_spec = LANGUAGE_REGISTRY[fallback_code]

    cleaned = text.strip()
    if not cleaned:
        return DetectedLanguageResult(
            detected_code=fallback_spec.code,
            english_name=fallback_spec.english_name,
            native_name=fallback_spec.native_name,
            confidence="fallback",
            detection_method="ui_or_default_fallback",
            is_transliterated=False,
        )

    # 1. Native Script Analysis
    script_counts = {}
    for code, pattern in SCRIPT_PATTERNS:
        matches = len(pattern.findall(cleaned))
        if matches > 0:
            script_counts[code] = matches

    if script_counts:
        top_script_code = max(script_counts, key=script_counts.get)
        
        # Differentiate Marathi vs Hindi in Devanagari
        if top_script_code == "hi":
            # If UI language is Hindi, Devanagari queries remain Hindi
            if ui_language == "hi":
                top_script_code = "hi"
            elif ui_language == "mr":
                top_script_code = "mr"
            else:
                tokens = set(cleaned.split())
                if any(w in MARATHI_WORDS for w in tokens):
                    top_script_code = "mr"

        spec = LANGUAGE_REGISTRY[top_script_code]
        return DetectedLanguageResult(
            detected_code=spec.code,
            english_name=spec.english_name,
            native_name=spec.native_name,
            confidence="high",
            detection_method="script_analysis",
            is_transliterated=False,
        )

    # 2. Transliteration / Romanized Code-Mixing Analysis (Latin alphabet)
    words = [w.lower() for w in re.findall(r"\b[a-zA-Z]+\b", cleaned)]
    if words:
        scores: Dict[str, int] = {lang: 0 for lang in TRANSLITERATION_LEXICONS}
        for word in words:
            for lang, keywords in TRANSLITERATION_LEXICONS.items():
                if word in keywords:
                    scores[lang] += 1

        top_lang = max(scores, key=scores.get)
        if scores[top_lang] > 0:
            spec = LANGUAGE_REGISTRY[top_lang]
            return DetectedLanguageResult(
                detected_code=spec.code,
                english_name=spec.english_name,
                native_name=spec.native_name,
                confidence="medium",
                detection_method="transliteration_keywords",
                is_transliterated=True,
            )

        # Check if query is primarily English words
        english_common = {"i", "what", "is", "my", "payment", "received", "difference", "how", "much", "sold", "cotton", "rate", "hamali"}
        eng_matches = sum(1 for w in words if w in english_common)
        if eng_matches >= 2:
            spec = LANGUAGE_REGISTRY["en"]
            return DetectedLanguageResult(
                detected_code="en",
                english_name="English",
                native_name="English",
                confidence="high",
                detection_method="transliteration_keywords",
                is_transliterated=False,
            )

    # 3. Graceful Fallback: Selected UI Language or Default Telugu
    return DetectedLanguageResult(
        detected_code=fallback_spec.code,
        english_name=fallback_spec.english_name,
        native_name=fallback_spec.native_name,
        confidence="fallback",
        detection_method="ui_or_default_fallback",
        is_transliterated=False,
    )
