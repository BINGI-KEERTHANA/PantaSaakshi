from backend.app.services.benchmark_suite import (
    run_mock_benchmark,
    run_live_benchmark,
    LiveBenchmarkController,
    BENCHMARK_CASES,
)
from backend.app.services.gemini_service import get_tts_speech_config
import pytest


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


def test_live_benchmark_budget_and_prerequisites():
    """
    Verifies that live benchmark enforces the 9-request budget cap
    and refuses to run without actual audio/image assets or API key.
    """
    controller = LiveBenchmarkController(data_dir="nonexistent_dir")
    status = controller.check_prerequisites()
    assert status["can_proceed"] is False

    # Verify budget limit raises on 10th request
    for i in range(1, 10):
        controller._increment_request(f"Test request {i}")
    assert controller.request_count == 9

    with pytest.raises(RuntimeError, match="Strict budget exceeded"):
        controller._increment_request("Request 10 (exceeds budget)")

    # run_live_benchmark should cleanly stop and report missing prerequisite
    outcome = run_live_benchmark(data_dir="nonexistent_dir")
    assert outcome["request_count"] == 0
    assert "error" in outcome

    # When assets and key exist, verify ready status without making live calls
    outcome_ready = run_live_benchmark()
    assert outcome_ready["request_count"] == 0
    assert outcome_ready["status"] == "ready"

