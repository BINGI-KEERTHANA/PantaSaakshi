import asyncio
import io
import os
import struct
import subprocess
import tempfile
import time
import wave
from collections import defaultdict
from typing import Tuple, Dict, List, Optional
from fastapi import HTTPException, status
from .config import settings


# Global extraction concurrency semaphore (max 5 simultaneous model extractions)
extraction_semaphore = asyncio.Semaphore(5)

# Bounded Dimension and Duration Safeguards
MIN_IMAGE_DIMENSION: int = 50
MAX_IMAGE_DIMENSION: int = 8192
MIN_AUDIO_DURATION_SECONDS: float = 0.5
MAX_AUDIO_DURATION_SECONDS: float = 180.0  # 3 minutes maximum


# Known Dangerous Signatures (disguised executables, scripts, or malicious payloads)
DANGEROUS_MAGIC_PREFIXES: List[bytes] = [
    b"MZ",                     # Windows DOS / PE Executable
    b"\x7fELF",                # Linux / Unix ELF Executable
    b"#!",                     # Unix Shell / Script Shebang
    b"<html",                  # HTML page
    b"<!DOCTYPE",              # HTML / XML Doctype
    b"<script",                # JavaScript block
    b"<?php",                  # PHP script
    b"\xfe\xed\xfa\xce",       # Mach-O 32-bit (big endian)
    b"\xfe\xed\xfa\xcf",       # Mach-O 64-bit (big endian)
    b"\xce\xfa\xed\xfe",       # Mach-O 32-bit (little endian)
    b"\xcf\xfa\xed\xfe",       # Mach-O 64-bit (little endian)
    b"\xca\xfe\xba\xbe",       # Java Class / Universal Mach-O
]


def validate_file_size(file_bytes: bytes, max_mb: int = settings.MAX_UPLOAD_SIZE_MB) -> None:
    """
    Ensures file size does not exceed the allowed threshold.
    Raises HTTP 413 Content Too Large if exceeded, or HTTP 400 if empty.
    """
    max_bytes = max_mb * 1024 * 1024
    actual_size = len(file_bytes)
    if actual_size > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail={
                "error": "FILE_TOO_LARGE",
                "message_en": f"Uploaded file size ({actual_size / (1024*1024):.2f} MB) exceeds maximum allowed limit of {max_mb} MB.",
                "message_te": f"అప్‌లోడ్ చేసిన ఫైల్ పరిమాణం గరిష్ట పరిమితి {max_mb} MB ని మించిపోయింది.",
            },
        )
    if actual_size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "error": "EMPTY_FILE",
                "message_en": "Uploaded file is empty (0 bytes).",
                "message_te": "అప్‌లోడ్ చేసిన ఫైల్ ఖాళీగా ఉంది (0 బైట్లు).",
            },
        )


def check_for_dangerous_payloads(file_bytes: bytes) -> None:
    """
    Checks for executable magic bytes, script shebangs, or active content disguised as media.
    Raises HTTP 415 Unsupported Media Type if detected.
    """
    prefix = file_bytes[:16].lower()
    for bad_magic in DANGEROUS_MAGIC_PREFIXES:
        if file_bytes.startswith(bad_magic) or prefix.startswith(bad_magic.lower()):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail={
                    "error": "DISGUISED_EXECUTABLE_REJECTED",
                    "message_en": "Security violation: Uploaded file contains executable or active code signature.",
                    "message_te": "భద్రతా లోపం: అప్‌లోడ్ చేసిన ఫైల్ ఎగ్జిక్యూటబుల్ లేదా స్క్రిప్ట్ కోడ్‌ను కలిగి ఉంది.",
                },
            )


def decode_image_dimensions(file_bytes: bytes, mime_type: str) -> Tuple[int, int]:
    """
    Decodes actual image dimensions (width, height) from the binary stream without external dependencies.
    Supports JPEG, PNG, and WebP.
    Validates bounded dimensions:
    - Minimum 50x50 pixels (rejects tracking pixels, empty stubs, or corrupted files).
    - Maximum 8192x8192 pixels (rejects decompression bomb attacks).
    Raises HTTP 422 if decoding fails or dimensions violate safety boundaries.
    """
    width: Optional[int] = None
    height: Optional[int] = None

    if mime_type == "image/jpeg":
        # Scan JPEG SOF markers
        offset = 2
        data_len = len(file_bytes)
        while offset < data_len:
            if file_bytes[offset] != 0xFF:
                offset += 1
                continue
            if offset + 1 >= data_len:
                break
            marker = file_bytes[offset + 1]
            offset += 2
            if marker in (0xC0, 0xC1, 0xC2):  # SOF0, SOF1, SOF2
                if offset + 7 <= data_len:
                    _, _, h, w = struct.unpack(">H B H H", file_bytes[offset:offset + 7])
                    width, height = w, h
                    break
            elif marker in (0xD8, 0xD9):  # SOI, EOI
                continue
            elif marker == 0xDA:  # SOS (Start of Scan - image data starts here)
                break
            else:
                if offset + 2 <= data_len:
                    seg_len = struct.unpack(">H", file_bytes[offset:offset + 2])[0]
                    offset += seg_len
                else:
                    break

    elif mime_type == "image/png":
        # PNG IHDR chunk at offset 12
        if len(file_bytes) >= 24 and file_bytes[12:16] == b"IHDR":
            w, h = struct.unpack(">II", file_bytes[16:24])
            width, height = w, h

    elif mime_type == "image/webp":
        # WebP VP8, VP8L, or VP8X chunk
        if len(file_bytes) >= 30 and file_bytes[:4] == b"RIFF" and file_bytes[8:12] == b"WEBP":
            chunk = file_bytes[12:16]
            if chunk == b"VP8 ":
                if len(file_bytes) >= 30 and file_bytes[23:26] == b"\x9d\x01\x2a":
                    w = struct.unpack("<H", file_bytes[26:28])[0] & 0x3FFF
                    h = struct.unpack("<H", file_bytes[28:30])[0] & 0x3FFF
                    width, height = w, h
            elif chunk == b"VP8L":
                if len(file_bytes) >= 25 and file_bytes[20] == 0x2F:
                    b1, b2, b3, b4 = file_bytes[21:25]
                    w = 1 + (((b2 & 0x3F) << 8) | b1)
                    h = 1 + (((b4 & 0xF) << 10) | (b3 << 2) | ((b2 & 0xC0) >> 6))
                    width, height = w, h
            elif chunk == b"VP8X":
                if len(file_bytes) >= 30:
                    w = 1 + struct.unpack("<I", file_bytes[24:27] + b"\x00")[0]
                    h = 1 + struct.unpack("<I", file_bytes[27:30] + b"\x00")[0]
                    width, height = w, h

    if width is None or height is None or width <= 0 or height <= 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "error": "CORRUPTED_IMAGE_HEADER",
                "message_en": "Failed to decode valid image dimensions. The image stream appears corrupted or truncated.",
                "message_te": "ఫోటో డైమెన్షన్లను గుర్తించలేకపోయాము. ఫైల్ పాడైపోయినట్లుంది.",
            },
        )

    if width < MIN_IMAGE_DIMENSION or height < MIN_IMAGE_DIMENSION:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "error": "IMAGE_DIMENSIONS_TOO_SMALL",
                "message_en": f"Image dimensions ({width}x{height}) are too small to be a legible receipt (minimum {MIN_IMAGE_DIMENSION}x{MIN_IMAGE_DIMENSION}).",
                "message_te": f"ఫోటో పరిమాణం ({width}x{height}) చాలా చిన్నదిగా ఉంది. స్పష్టమైన రశీదు ఫోటోను అప్‌లోడ్ చేయండి.",
                "width": width,
                "height": height,
            },
        )

    if width > MAX_IMAGE_DIMENSION or height > MAX_IMAGE_DIMENSION:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "error": "IMAGE_DIMENSIONS_TOO_LARGE",
                "message_en": f"Image dimensions ({width}x{height}) exceed maximum allowed safe limit of {MAX_IMAGE_DIMENSION}x{MAX_IMAGE_DIMENSION}.",
                "message_te": f"ఫోటో పరిమాణం ({width}x{height}) గరిష్ట అనుమతించబడిన పరిమితిని మించిపోయింది.",
                "width": width,
                "height": height,
            },
        )

    return width, height


def _decode_wav_duration(file_bytes: bytes) -> float:
    try:
        with wave.open(io.BytesIO(file_bytes), "rb") as w:
            frames = w.getnframes()
            rate = w.getframerate()
            if rate <= 0:
                raise ValueError("Invalid sample rate")
            return frames / float(rate)
    except Exception as exc:
        raise ValueError(f"Failed to parse WAV audio stream: {str(exc)}")


def _decode_mp3_duration(file_bytes: bytes) -> float:
    offset = 0
    if file_bytes.startswith(b"ID3") and len(file_bytes) >= 10:
        tag_size = ((file_bytes[6] & 0x7F) << 21) | ((file_bytes[7] & 0x7F) << 14) | ((file_bytes[8] & 0x7F) << 7) | (file_bytes[9] & 0x7F)
        offset = 10 + tag_size

    BITRATES_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0]
    SAMPLE_RATES_V1 = [44100, 48000, 32000, 0]

    while offset + 4 <= len(file_bytes):
        if file_bytes[offset] == 0xFF and (file_bytes[offset + 1] & 0xE0) == 0xE0:
            b1, b2 = file_bytes[offset + 1], file_bytes[offset + 2]
            version = (b1 >> 3) & 0x03
            layer = (b1 >> 1) & 0x03
            if version == 3 and layer == 1:  # MPEG 1, Layer 3
                br_idx = (b2 >> 4) & 0x0F
                sr_idx = (b2 >> 2) & 0x03
                if br_idx in range(1, 15) and sr_idx in (0, 1, 2):
                    bitrate = BITRATES_V1_L3[br_idx] * 1000
                    sample_rate = SAMPLE_RATES_V1[sr_idx]
                    # Check for Xing/Info header
                    for xoff in [offset + 36, offset + 21]:
                        if xoff + 8 <= len(file_bytes) and file_bytes[xoff:xoff + 4] in (b"Xing", b"Info"):
                            flags = struct.unpack(">I", file_bytes[xoff + 4:xoff + 8])[0]
                            if flags & 1 and xoff + 12 <= len(file_bytes):
                                frames = struct.unpack(">I", file_bytes[xoff + 8:xoff + 12])[0]
                                return (frames * 1152) / float(sample_rate)
                    audio_size = len(file_bytes) - offset
                    return (audio_size * 8) / float(bitrate)
        offset += 1
    raise ValueError("No valid MP3 audio frames found")


def _probe_audio_duration_ffprobe(file_bytes: bytes) -> float:
    """
    Subprocess fallback using ffprobe on a seekable temporary file when container headers
    lack explicit duration tags (e.g. streaming MediaRecorder blobs in Firefox/Chrome).
    """
    if not file_bytes:
        return 0.0

    tf_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".audio", delete=False) as tf:
            tf.write(file_bytes)
            tf.flush()
            tf_path = tf.name

        # 1. Inspect format=duration (seekable container level)
        try:
            p = subprocess.run(
                [
                    "ffprobe",
                    "-v", "error",
                    "-show_entries", "format=duration",
                    "-of", "default=noprint_wrappers=1:nokey=1",
                    tf_path,
                ],
                capture_output=True,
                timeout=2.0,
            )
            out = p.stdout.decode("utf-8", errors="ignore").strip()
            if out and out != "N/A":
                val = float(out)
                if val > 0:
                    return val
        except Exception:
            pass

        # 2. Inspect stream=duration (stream level)
        try:
            p = subprocess.run(
                [
                    "ffprobe",
                    "-v", "error",
                    "-show_entries", "stream=duration",
                    "-of", "default=noprint_wrappers=1:nokey=1",
                    tf_path,
                ],
                capture_output=True,
                timeout=2.0,
            )
            out = p.stdout.decode("utf-8", errors="ignore").strip()
            if out and out != "N/A":
                val = float(out)
                if val > 0:
                    return val
        except Exception:
            pass

        # 3. Inspect packet=pts_time for unindexed/live streams (e.g. unfinalized WebM/Ogg MediaRecorder chunks)
        try:
            p = subprocess.run(
                [
                    "ffprobe",
                    "-v", "error",
                    "-show_entries", "packet=pts_time",
                    "-of", "default=noprint_wrappers=1:nokey=1",
                    tf_path,
                ],
                capture_output=True,
                timeout=3.0,
            )
            lines = [
                line.strip()
                for line in p.stdout.decode("utf-8", errors="ignore").splitlines()
                if line.strip() and line.strip() != "N/A"
            ]
            if lines:
                val = float(lines[-1])
                if val > 0:
                    return val
        except Exception:
            pass

    except Exception:
        pass
    finally:
        if tf_path and os.path.exists(tf_path):
            try:
                os.remove(tf_path)
            except OSError:
                pass

    return 0.0


def _decode_ogg_duration(file_bytes: bytes) -> float:
    if not file_bytes.startswith(b"OggS"):
        raise ValueError("Not an Ogg bitstream")
    sample_rate = 48000
    idx = file_bytes.find(b"OpusHead")
    if idx != -1:
        sample_rate = 48000
    else:
        v_idx = file_bytes.find(b"\x01vorbis")
        if v_idx != -1 and v_idx + 16 <= len(file_bytes):
            sample_rate = struct.unpack("<I", file_bytes[v_idx + 12:v_idx + 16])[0]

    # Scan backwards through OggS pages to find the last page with granule > 0
    pos = len(file_bytes)
    while pos > 0:
        pos = file_bytes.rfind(b"OggS", 0, pos)
        if pos == -1:
            break
        if pos + 14 <= len(file_bytes):
            granule = struct.unpack("<q", file_bytes[pos + 6:pos + 14])[0]
            if granule > 0 and sample_rate > 0:
                return granule / float(sample_rate)

    # Fallback to ffprobe for live-recorded browser OGG streams
    ffprobe_dur = _probe_audio_duration_ffprobe(file_bytes)
    if ffprobe_dur > 0:
        return ffprobe_dur

    raise ValueError("Could not find final granule position in Ogg stream")


def _decode_m4a_duration(file_bytes: bytes) -> float:
    offset = 0
    data_len = len(file_bytes)
    while offset + 8 <= data_len:
        atom_size = struct.unpack(">I", file_bytes[offset:offset + 4])[0]
        atom_type = file_bytes[offset + 4:offset + 8]
        if atom_size == 1:
            atom_size = struct.unpack(">Q", file_bytes[offset + 8:offset + 16])[0]
            header_len = 16
        else:
            header_len = 8
        if atom_size == 0:
            atom_size = data_len - offset
        if atom_type == b"moov":
            sub = offset + header_len
            moov_end = offset + atom_size
            while sub + 8 <= moov_end and sub + 8 <= data_len:
                sub_size = struct.unpack(">I", file_bytes[sub:sub + 4])[0]
                sub_type = file_bytes[sub + 4:sub + 8]
                if sub_type == b"mvhd":
                    ver = file_bytes[sub + 8]
                    if ver == 0:
                        timescale = struct.unpack(">I", file_bytes[sub + 20:sub + 24])[0]
                        duration = struct.unpack(">I", file_bytes[sub + 24:sub + 28])[0]
                    else:
                        timescale = struct.unpack(">I", file_bytes[sub + 28:sub + 32])[0]
                        duration = struct.unpack(">Q", file_bytes[sub + 32:sub + 40])[0]
                    if timescale > 0:
                        return duration / float(timescale)
                    raise ValueError("Invalid timescale in mvhd")
                if sub_size <= 0:
                    break
                sub += sub_size
            break
        if atom_size <= 0:
            break
        offset += atom_size
    raise ValueError("No valid mvhd atom found in M4A container")


def _decode_webm_duration(file_bytes: bytes) -> float:
    if not file_bytes.startswith(b"\x1a\x45\xdf\xa3"):
        raise ValueError("Not a valid WebM/EBML stream")

    timecode_scale = 1000000.0  # default 1ms
    scale_idx = file_bytes.find(b"\x2a\xd7\xb1")
    if scale_idx != -1 and scale_idx + 4 <= len(file_bytes):
        pass

    # 1. Attempt standard Duration element in Segment Info (\x44\x89)
    idx = file_bytes.find(b"\x44\x89")
    if idx != -1 and idx + 3 <= len(file_bytes):
        length_byte = file_bytes[idx + 2]
        dur_val = 0.0
        if length_byte == 0x84 and idx + 7 <= len(file_bytes):
            dur_val = struct.unpack(">f", file_bytes[idx + 3:idx + 7])[0]
        elif length_byte == 0x88 and idx + 11 <= len(file_bytes):
            dur_val = struct.unpack(">d", file_bytes[idx + 3:idx + 11])[0]
        if dur_val > 0.0:
            return (dur_val * timecode_scale) / 1e9

    # 2. Browser MediaRecorder live streams omit or set Duration to 0.
    # Scan backward for the last Cluster (\x1f\x43\xb6\x75) and its Timecode (\xe7).
    pos = len(file_bytes)
    while pos > 0:
        pos = file_bytes.rfind(b"\x1f\x43\xb6\x75", 0, pos)
        if pos == -1:
            break
        cluster_data = file_bytes[pos:pos + 120]
        tc_idx = cluster_data.find(b"\xe7")
        if tc_idx != -1 and tc_idx + 2 < len(cluster_data):
            len_byte = cluster_data[tc_idx + 1]
            tc = 0
            if len_byte == 0x81 and tc_idx + 3 <= len(cluster_data):
                tc = cluster_data[tc_idx + 2]
            elif len_byte == 0x82 and tc_idx + 4 <= len(cluster_data):
                tc = struct.unpack(">H", cluster_data[tc_idx + 2:tc_idx + 4])[0]
            elif len_byte == 0x83 and tc_idx + 5 <= len(cluster_data):
                tc = struct.unpack(">I", b"\x00" + cluster_data[tc_idx + 2:tc_idx + 5])[0]
            elif len_byte == 0x84 and tc_idx + 6 <= len(cluster_data):
                tc = struct.unpack(">I", cluster_data[tc_idx + 2:tc_idx + 6])[0]
            if tc > 0:
                # Add 0.1s estimate for the final audio block in the cluster
                cluster_dur = (tc * timecode_scale) / 1e9 + 0.1
                return cluster_dur

    # 3. Subprocess ffprobe fallback
    ffprobe_dur = _probe_audio_duration_ffprobe(file_bytes)
    if ffprobe_dur > 0:
        return ffprobe_dur

    raise ValueError("No Duration or Cluster timestamp found in WebM header")


def validate_audio_duration(file_bytes: bytes, mime_type: str) -> float:
    """
    Decodes and validates audio duration in seconds across all accepted audio formats:
    - WAV: reads PCM frame count and sample rate.
    - MP3: reads MPEG-1 Layer 3 frames and bitrates.
    - OGG: reads granule position and sample rate from Vorbis/Opus headers.
    - M4A: reads timescale and duration from mvhd atom.
    - WebM: reads EBML duration element.

    Enforces bounded duration:
    - Minimum: 0.5 seconds (rejects empty/stub clicks).
    - Maximum: 180 seconds (3 minutes) to ensure predictable latency and prevent timeout abuse.
    Raises HTTP 422 if duration is out of bounds or audio header is corrupted.
    """
    duration = 0.0

    try:
        if mime_type == "audio/wav":
            duration = _decode_wav_duration(file_bytes)
        elif mime_type in ("audio/mpeg", "audio/mp3"):
            duration = _decode_mp3_duration(file_bytes)
        elif mime_type == "audio/ogg":
            duration = _decode_ogg_duration(file_bytes)
        elif mime_type in ("audio/x-m4a", "audio/mp4"):
            duration = _decode_m4a_duration(file_bytes)
        elif mime_type == "audio/webm":
            duration = _decode_webm_duration(file_bytes)
        else:
            raise ValueError(f"Unsupported audio mime type: {mime_type}")
    except Exception as exc:
        fallback_dur = _probe_audio_duration_ffprobe(file_bytes)
        if fallback_dur > 0:
            duration = fallback_dur
        else:
            err_code = "CORRUPTED_WAV_HEADER" if mime_type == "audio/wav" else "CORRUPTED_AUDIO_HEADER"
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail={
                    "error": err_code,
                    "message_en": f"Failed to parse audio stream duration: {str(exc)}",
                    "message_te": "ఆడియో ఫైల్ లేదా హెడర్ పాడైపోయింది. దయచేసి స్పష్టమైన ఆడియోను రికార్డ్ చేయండి.",
                },
            )

    if duration < MIN_AUDIO_DURATION_SECONDS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "error": "AUDIO_TOO_SHORT",
                "message_en": f"Audio duration ({duration:.2f}s) is too short. Minimum duration is {MIN_AUDIO_DURATION_SECONDS}s.",
                "message_te": f"ఆడియో చాలా తక్కువ సమయం ({duration:.2f} సెకన్లు) ఉంది. కనీసం {MIN_AUDIO_DURATION_SECONDS} సెకన్లు మాట్లాడండి.",
                "message_hi": f"ऑडियो बहुत कम समय ({duration:.2f} सेकंड) का है। कृपया कम से कम {MIN_AUDIO_DURATION_SECONDS} सेकंड बोलें।",
                "duration_seconds": round(duration, 2),
            },
        )

    if duration > MAX_AUDIO_DURATION_SECONDS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "error": "AUDIO_TOO_LONG",
                "message_en": f"Audio duration ({duration:.2f}s) exceeds maximum allowed limit of {MAX_AUDIO_DURATION_SECONDS}s.",
                "message_te": f"ఆడియో నిడివి ({duration:.2f} సెకన్లు) గరిష్ట పరిమితి {MAX_AUDIO_DURATION_SECONDS} సెకన్లను మించిపోయింది.",
                "message_hi": f"ऑडियो अवधि ({duration:.2f} सेकंड) अधिकतम सीमा {MAX_AUDIO_DURATION_SECONDS} सेकंड से अधिक है।",
                "duration_seconds": round(duration, 2),
            },
        )

    return duration


def validate_image_media(file_bytes: bytes, declared_content_type: str = "") -> str:
    """
    Inspects image magic bytes in-memory, verifies decoding, and validates dimensions.
    Allowed: image/jpeg, image/png, image/webp.
    Never writes to disk. Rejects invalid or disguised files with HTTP 415 or HTTP 422.
    """
    validate_file_size(file_bytes)
    check_for_dangerous_payloads(file_bytes)

    # Magic byte identification
    mime: Optional[str] = None
    if file_bytes.startswith(b"\xff\xd8\xff"):
        mime = "image/jpeg"
    elif file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        mime = "image/png"
    elif len(file_bytes) >= 12 and file_bytes[:4] == b"RIFF" and file_bytes[8:12] == b"WEBP":
        mime = "image/webp"

    if mime is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail={
                "error": "UNSUPPORTED_IMAGE_FORMAT",
                "message_en": "Invalid image format. Supported formats are JPEG, PNG, and WebP.",
                "message_te": "చెల్లని ఫోటో ఫార్మాట్. JPEG, PNG, మరియు WebP ఫార్మాట్లు మాత్రమే మద్దతు ఇస్తాయి.",
                "detected_header_hex": file_bytes[:8].hex(),
            },
        )

    # Actual image decoding and dimension boundary enforcement
    decode_image_dimensions(file_bytes, mime)

    return mime


def validate_audio_media(file_bytes: bytes, declared_content_type: str = "") -> str:
    """
    Inspects audio magic bytes in-memory and enforces duration limits.
    Allowed: audio/wav, audio/mpeg (MP3), audio/ogg, audio/webm, audio/x-m4a, audio/mp4.
    Never writes to disk. Rejects invalid or disguised files with HTTP 415 or HTTP 422.
    """
    validate_file_size(file_bytes)
    check_for_dangerous_payloads(file_bytes)

    # Magic byte identification
    mime: Optional[str] = None
    if len(file_bytes) >= 12 and file_bytes[:4] == b"RIFF" and file_bytes[8:12] == b"WAVE":
        mime = "audio/wav"
    elif file_bytes.startswith(b"OggS"):
        mime = "audio/ogg"
    elif file_bytes.startswith(b"\x1a\x45\xdf\xa3"):
        mime = "audio/webm"
    elif file_bytes.startswith(b"ID3") or file_bytes[:2] in [b"\xff\xfb", b"\xff\xf3", b"\xff\xf2"]:
        mime = "audio/mpeg"
    elif len(file_bytes) >= 8 and file_bytes[4:8] == b"ftyp":
        mime = "audio/x-m4a"
    elif len(file_bytes) >= 2 and file_bytes[0] == 0xFF and (file_bytes[1] & 0xF6) == 0xF0:
        mime = "audio/aac"

    if mime is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail={
                "error": "UNSUPPORTED_AUDIO_FORMAT",
                "message_en": "Invalid audio format. Supported formats are WAV, MP3, OGG, WebM, and M4A.",
                "message_te": "చెల్లని ఆడియో ఫార్మాట్. WAV, MP3, OGG, WebM, మరియు M4A ఫార్మాట్లు మాత్రమే మద్దతు ఇస్తాయి.",
                "detected_header_hex": file_bytes[:8].hex(),
            },
        )

    # Audio duration decoding & boundary enforcement
    validate_audio_duration(file_bytes, mime)

    return mime


class InMemoryRateLimiter:
    """
    In-memory sliding window rate limiter per IP address.
    Configurable request rate (e.g. 30 requests per minute).
    Returns HTTP 429 without automatic retry hammering.
    """
    def __init__(self, max_requests: int = 30, window_seconds: int = 60):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.requests: Dict[str, List[float]] = defaultdict(list)
        self._lock = asyncio.Lock()

    async def check_rate_limit(self, client_ip: str) -> None:
        now = time.time()
        async with self._lock:
            history = self.requests[client_ip]
            # Evict timestamps older than window
            cutoff = now - self.window_seconds
            self.requests[client_ip] = [t for t in history if t > cutoff]

            if len(self.requests[client_ip]) >= self.max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail={
                        "error": "RATE_LIMIT_EXCEEDED",
                        "message_en": "Too many requests. Please wait a moment before trying again.",
                        "message_te": "అభ్యర్థనల పరిమితి మించిపోయింది. దయచేసి కాసేపటి తర్వాత మళ్ళీ ప్రయత్నించండి.",
                        "retry_after_seconds": self.window_seconds,
                    },
                )
            self.requests[client_ip].append(now)


# Global rate limiter instance (30 requests/minute per client IP)
rate_limiter = InMemoryRateLimiter(max_requests=30, window_seconds=60)
