import io
import wave
import pytest
from pathlib import Path
from fastapi import HTTPException
from backend.app.core.media_validator import (
    validate_file_size,
    validate_image_media,
    validate_audio_media,
    decode_image_dimensions,
    validate_audio_duration,
    check_for_dangerous_payloads,
    InMemoryRateLimiter,
)


def create_minimal_png(width: int = 100, height: int = 100) -> bytes:
    import struct
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    # Simple placeholder CRC
    return b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + ihdr_data + b"\x00\x00\x00\x00"


def create_minimal_jpeg(width: int = 100, height: int = 100) -> bytes:
    import struct
    sof = struct.pack(">H B H H B", 17, 8, height, width, 3) + b"\x01\x11\x00\x02\x11\x01\x03\x11\x01"
    return (
        b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00H\x00H\x00\x00"
        b"\xff\xc0" + sof + b"\xff\xd9"
    )


def create_minimal_webp(width: int = 100, height: int = 100) -> bytes:
    import struct
    w_bytes = struct.pack("<I", width - 1)[:3]
    h_bytes = struct.pack("<I", height - 1)[:3]
    return (
        b"RIFF\x24\x00\x00\x00WEBPVP8X\x0a\x00\x00\x00\x00\x00\x00\x00"
        + w_bytes + h_bytes + b"\x00\x00"
    )


def create_minimal_wav(duration_seconds: float = 1.0, rate: int = 16000) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        n_frames = int(duration_seconds * rate)
        w.writeframes(b"\x00\x00" * n_frames)
    return buf.getvalue()


def test_valid_image_decoding_and_dimension_bounds():
    # JPEG (100x100)
    jpeg_bytes = create_minimal_jpeg(100, 100)
    assert validate_image_media(jpeg_bytes) == "image/jpeg"

    # PNG (200x150)
    png_bytes = create_minimal_png(200, 150)
    assert validate_image_media(png_bytes) == "image/png"

    # WebP (300x250)
    webp_bytes = create_minimal_webp(300, 250)
    assert validate_image_media(webp_bytes) == "image/webp"

    # Benchmark assets verification
    receipt_path = Path("data/benchmark/handwritten_receipt.jpg")
    if receipt_path.exists():
        receipt_bytes = receipt_path.read_bytes()
        assert validate_image_media(receipt_bytes) == "image/jpeg"
        w, h = decode_image_dimensions(receipt_bytes, "image/jpeg")
        assert w == 900 and h == 1600

    incomplete_path = Path("data/benchmark/incomplete_receipt.jpg")
    if incomplete_path.exists():
        incomplete_bytes = incomplete_path.read_bytes()
        assert validate_image_media(incomplete_bytes) == "image/jpeg"
        w, h = decode_image_dimensions(incomplete_bytes, "image/jpeg")
        assert w == 1600 and h == 1578


def test_image_dimensions_too_small_rejected():
    tiny_jpeg = create_minimal_jpeg(10, 10)  # Below min 50x50
    with pytest.raises(HTTPException) as exc_info:
        validate_image_media(tiny_jpeg, "image/jpeg")
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["error"] == "IMAGE_DIMENSIONS_TOO_SMALL"


def test_image_dimensions_too_large_rejected():
    huge_png = create_minimal_png(10000, 10000)  # Exceeds max 8192x8192
    with pytest.raises(HTTPException) as exc_info:
        validate_image_media(huge_png, "image/png")
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["error"] == "IMAGE_DIMENSIONS_TOO_LARGE"


def test_corrupted_image_header_rejected():
    corrupted_jpeg = b"\xff\xd8\xff\xe0\x00\x10JFIF" + b"\x00" * 50  # No SOF segment
    with pytest.raises(HTTPException) as exc_info:
        validate_image_media(corrupted_jpeg, "image/jpeg")
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["error"] == "CORRUPTED_IMAGE_HEADER"


def test_valid_audio_duration_validation():
    # 1.0s WAV
    wav_bytes = create_minimal_wav(duration_seconds=1.0)
    assert validate_audio_media(wav_bytes) == "audio/wav"

    # Benchmark audio verification (18.03s)
    audio_path = Path("data/benchmark/telugu_sample.wav")
    if audio_path.exists():
        audio_bytes = audio_path.read_bytes()
        assert validate_audio_media(audio_bytes) == "audio/wav"
        dur = validate_audio_duration(audio_bytes, "audio/wav")
        assert 17.0 < dur < 19.0


def test_audio_too_short_rejected():
    # 0.2s WAV (below 0.5s minimum)
    short_wav = create_minimal_wav(duration_seconds=0.2)
    with pytest.raises(HTTPException) as exc_info:
        validate_audio_media(short_wav, "audio/wav")
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["error"] == "AUDIO_TOO_SHORT"


def test_audio_too_long_rejected():
    # 200s WAV (exceeds 180s maximum)
    long_wav = create_minimal_wav(duration_seconds=200.0, rate=8000)
    with pytest.raises(HTTPException) as exc_info:
        validate_audio_media(long_wav, "audio/wav")
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["error"] == "AUDIO_TOO_LONG"


def test_corrupted_wav_header_rejected():
    corrupted_wav = b"RIFF\x24\x00\x00\x00WAVEfmt " + b"\xff" * 50
    with pytest.raises(HTTPException) as exc_info:
        validate_audio_media(corrupted_wav, "audio/wav")
    assert exc_info.value.status_code == 422
    assert exc_info.value.detail["error"] == "CORRUPTED_WAV_HEADER"


def test_oversized_file_rejected_with_413():
    # 11 MB payload (exceeds 10 MB limit)
    big_bytes = b"\x00" * (11 * 1024 * 1024)
    with pytest.raises(HTTPException) as exc_info:
        validate_file_size(big_bytes, max_mb=10)
    assert exc_info.value.status_code == 413
    assert exc_info.value.detail["error"] == "FILE_TOO_LARGE"


def test_empty_file_rejected_with_400():
    empty_bytes = b""
    with pytest.raises(HTTPException) as exc_info:
        validate_file_size(empty_bytes, max_mb=10)
    assert exc_info.value.status_code == 400
    assert exc_info.value.detail["error"] == "EMPTY_FILE"


def test_disguised_executable_rejected_with_415():
    # Windows PE executable disguised with a .jpg extension
    fake_jpg = b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff\x00\x00"
    with pytest.raises(HTTPException) as exc_info:
        validate_image_media(fake_jpg, "image/jpeg")
    assert exc_info.value.status_code == 415
    assert exc_info.value.detail["error"] == "DISGUISED_EXECUTABLE_REJECTED"

    # Linux ELF executable disguised as .wav
    fake_wav = b"\x7fELF\x02\x01\x01\x00" + b"\x00" * 20
    with pytest.raises(HTTPException) as exc_info:
        validate_audio_media(fake_wav, "audio/wav")
    assert exc_info.value.status_code == 415
    assert exc_info.value.detail["error"] == "DISGUISED_EXECUTABLE_REJECTED"

    # Shell script disguised as image
    fake_script = b"#!/bin/bash\nrm -rf /"
    with pytest.raises(HTTPException) as exc_info:
        validate_image_media(fake_script, "image/png")
    assert exc_info.value.status_code == 415
    assert exc_info.value.detail["error"] == "DISGUISED_EXECUTABLE_REJECTED"

    # HTML page disguised as image
    fake_html = b"<html><body>Malicious</body></html>"
    with pytest.raises(HTTPException) as exc_info:
        validate_image_media(fake_html, "image/jpeg")
    assert exc_info.value.status_code == 415


def test_unsupported_random_garbage_rejected_with_415():
    garbage = b"\x12\x34\x56\x78\x9a\xbc\xde\xf0" * 10
    with pytest.raises(HTTPException) as exc_info:
        validate_image_media(garbage, "image/jpeg")
    assert exc_info.value.status_code == 415
    assert exc_info.value.detail["error"] == "UNSUPPORTED_IMAGE_FORMAT"


@pytest.mark.asyncio
async def test_rate_limiter():
    limiter = InMemoryRateLimiter(max_requests=3, window_seconds=10)
    ip = "192.168.1.100"

    # 3 allowed requests
    await limiter.check_rate_limit(ip)
    await limiter.check_rate_limit(ip)
    await limiter.check_rate_limit(ip)

    # 4th request must raise HTTP 429
    with pytest.raises(HTTPException) as exc_info:
        await limiter.check_rate_limit(ip)
    assert exc_info.value.status_code == 429
    assert exc_info.value.detail["error"] == "RATE_LIMIT_EXCEEDED"
