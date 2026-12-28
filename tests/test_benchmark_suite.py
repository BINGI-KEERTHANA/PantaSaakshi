from backend.app.services.benchmark_suite import run_mock_benchmark, BENCHMARK_CASES
from backend.app.services.gemini_service import get_tts_speech_config


def test_benchmark_suite_mock_cases():
    """
    Validates that all benchmark test cases (including Telugu and multilingual cases) execute and satisfy their evaluation criteria.
    """
    results = run_mock_benchmark()
    assert len(results) == len(BENCHMARK_CASES) == 8

    for res in results:
        assert res.passed is True, f"Benchmark case {res.case_id} failed: {res.notes}"
        assert res.latency_ms >= 0


def test_kore_tts_voice_configuration():
    """
    Verifies that SpeechConfig correctly targets the Kore voice.
    """
    speech_cfg = get_tts_speech_config()
    voice_name = speech_cfg.voice_config.prebuilt_voice_config.voice_name
    assert voice_name == "Kore"
