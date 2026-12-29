import hashlib
import hmac
import logging
import secrets
import struct
import time
import uuid
import zlib
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta
from enum import StrEnum
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import HTTPException, status

from app.config import get_settings

logger = logging.getLogger("clearline.security")

# Hard image dimension/pixel caps against decompression-bomb payloads (pure Python).
MAX_IMAGE_PIXELS = 25_000_000
MAX_IMAGE_DIMENSION = 8192

_PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
_JPEG_SOF_MARKERS = frozenset({0xC0, 0xC1, 0xC2, 0xC3})

# Argon2id with OWASP-recommended parameters
_ph = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=4)


def normalize_email(email: str) -> str:
    return email.strip().lower()


def hash_password(password: str) -> str:
    return _ph.hash(password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        return _ph.verify(password_hash, plain_password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_refresh_token() -> str:
    return secrets.token_urlsafe(48)


def create_access_token(user_id: uuid.UUID) -> tuple[str, int]:
    settings = get_settings()
    now = datetime.now(UTC)
    expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    exp = now + expires_delta
    payload = {
        "sub": str(user_id),
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    token = jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
    return token, int(expires_delta.total_seconds())


def decode_access_token(token: str) -> uuid.UUID:
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
    except jwt.PyJWTError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_TOKEN", "message": "Invalid or expired access token."},
        ) from exc

    if payload.get("type") != "access" or not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_TOKEN", "message": "Malformed access token payload."},
        )
    try:
        return uuid.UUID(str(payload["sub"]))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "INVALID_TOKEN", "message": "Invalid token subject."},
        ) from exc


def constant_time_equals(provided: str, expected: str) -> bool:
    return hmac.compare_digest(provided.encode("utf-8"), expected.encode("utf-8"))


def _invalid_image_error(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"code": "INVALID_IMAGE", "message": message},
    )


def _check_dimensions(width: int, height: int) -> None:
    if width <= 0 or height <= 0 or max(width, height) > MAX_IMAGE_DIMENSION:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "IMAGE_DIMENSIONS_EXCEEDED",
                "message": f"Image dimensions must not exceed {MAX_IMAGE_DIMENSION}px per side.",
            },
        )
    if width * height > MAX_IMAGE_PIXELS:
        raise _invalid_image_error("Uploaded image exceeds safe pixel limits.")


def _validate_png_bytes(data: bytes) -> None:
    """Pure-Python PNG validation: signature, IHDR CRC32, dimensions, chunk framing, and IEND."""
    if len(data) < 33:
        raise _invalid_image_error("Corrupted or truncated PNG payload.")

    pos = len(_PNG_SIGNATURE)
    ihdr_seen = False
    iend_seen = False
    data_len = len(data)

    while pos + 8 <= data_len:
        length, chunk_type = struct.unpack(">I4s", data[pos : pos + 8])
        pos += 8
        if pos + length + 4 > data_len:
            raise _invalid_image_error("Truncated PNG chunk detected.")
        chunk_data = data[pos : pos + length]
        pos += length
        (stored_crc,) = struct.unpack(">I", data[pos : pos + 4])
        pos += 4

        if not ihdr_seen:
            if chunk_type != b"IHDR" or length != 13:
                raise _invalid_image_error("Invalid PNG IHDR chunk.")
            computed_crc = zlib.crc32(chunk_type + chunk_data) & 0xFFFFFFFF
            if computed_crc != stored_crc:
                raise _invalid_image_error("PNG IHDR checksum mismatch.")
            width, height = struct.unpack(">II", chunk_data[:8])
            _check_dimensions(width, height)
            ihdr_seen = True
        elif chunk_type == b"IEND":
            computed_crc = zlib.crc32(chunk_type + chunk_data) & 0xFFFFFFFF
            if computed_crc != stored_crc:
                raise _invalid_image_error("PNG IEND checksum mismatch.")
            iend_seen = True
            break

    if not ihdr_seen or not iend_seen:
        raise _invalid_image_error("PNG missing required IHDR or IEND chunk.")


def parse_jpeg_dimensions(data: bytes) -> tuple[int, int] | None:
    """Extract (width, height) from JPEG SOF0-SOF3 markers using Python stdlib only."""
    if len(data) < 4 or data[:2] != b"\xff\xd8":
        return None
    pos = 2
    size = len(data)
    while pos < size:
        if data[pos] != 0xFF:
            return None
        while pos < size and data[pos] == 0xFF:
            pos += 1
        if pos >= size:
            return None
        marker = data[pos]
        pos += 1
        if marker in (0xD8, 0xD9):  # SOI / EOI
            continue
        if marker == 0xDA:  # Start of Scan (no more header frames before image data)
            break
        if marker == 0x01 or 0xD0 <= marker <= 0xD7:  # standalone markers
            continue
        if pos + 2 > size:
            return None
        (seg_len,) = struct.unpack(">H", data[pos : pos + 2])
        if seg_len < 2 or pos + seg_len > size:
            return None
        if marker in _JPEG_SOF_MARKERS:
            if seg_len < 7:
                return None
            height, width = struct.unpack(">HH", data[pos + 3 : pos + 7])
            return width, height
        pos += seg_len
    return None


def _validate_jpeg_bytes(data: bytes) -> None:
    """Pure-Python JPEG validation: SOI/EOI markers and SOF0-SOF3 dimension bounds."""
    if len(data) < 16 or not data.startswith(b"\xff\xd8") or not data.endswith(b"\xff\xd9"):
        raise _invalid_image_error("Corrupted or truncated JPEG payload.")
    dims = parse_jpeg_dimensions(data)
    if dims is None:
        raise _invalid_image_error("JPEG missing valid SOF frame header.")
    _check_dimensions(dims[0], dims[1])


def _validate_pdf_bytes(data: bytes) -> None:
    """Verify PDF header and trailing %%EOF marker."""
    if not data.startswith(b"%PDF-") or b"%%EOF" not in data[-1024:]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "INVALID_FILE_TYPE",
                "message": "PDF file is corrupted or missing %%EOF trailer.",
            },
        )


def validate_receipt_bytes(data: bytes, max_bytes: int) -> tuple[str, str]:
    """
    Validates raw uploaded bytes against strict magic-byte and structural checks
    (pure Python stdlib — zero Pillow dependency).
    Returns (canonical_mime_type, file_extension).
    Never trusts client-supplied Content-Type or filename.
    """
    if len(data) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "EMPTY_FILE", "message": "Uploaded file is empty."},
        )
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail={
                "code": "FILE_TOO_LARGE",
                "message": f"Receipt exceeds maximum size of {max_bytes // (1024 * 1024)} MB.",
            },
        )
    if data.startswith(_PNG_SIGNATURE):
        _validate_png_bytes(data)
        return "image/png", ".png"
    if data.startswith(b"\xff\xd8\xff"):
        _validate_jpeg_bytes(data)
        return "image/jpeg", ".jpg"
    if data.startswith(b"%PDF-"):
        _validate_pdf_bytes(data)
        return "application/pdf", ".pdf"

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={
            "code": "INVALID_FILE_TYPE",
            "message": "Only genuine PNG, JPEG, and PDF files are accepted.",
        },
    )


def generate_storage_key(ext: str) -> str:
    return f"{uuid.uuid4().hex}{ext}"


class SlidingWindowRateLimiter:
    """Sliding-window rate limiter with optional Redis sorted-set backend."""

    def __init__(self) -> None:
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._redis_client: Any | None = None
        self._redis_url_loaded: str = ""

    def _get_redis(self) -> Any | None:
        url = get_settings().REDIS_URL.strip()
        if not url:
            return None
        if self._redis_client is not None and self._redis_url_loaded == url:
            return self._redis_client
        try:
            import redis

            self._redis_client = redis.from_url(url, socket_connect_timeout=1.5, socket_timeout=1.5)
            self._redis_url_loaded = url
            return self._redis_client
        except Exception:
            logger.warning("Failed initializing Redis rate limiter; falling back to in-memory.")
            return None

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        client = self._get_redis()
        if client is not None:
            try:
                now_ms = int(time.time() * 1000)
                cutoff_ms = now_ms - window_seconds * 1000
                rkey = f"clearline:rl:{key}"
                pipe = client.pipeline()
                pipe.zremrangebyscore(rkey, 0, cutoff_ms)
                pipe.zcard(rkey)
                pipe.zadd(rkey, {f"{now_ms}:{uuid.uuid4().hex}": now_ms})
                pipe.expire(rkey, window_seconds + 5)
                _, current_count, _, _ = pipe.execute()
                if int(current_count) >= max_requests:
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail={
                            "code": "RATE_LIMITED",
                            "message": "Too many requests. Please wait before retrying.",
                        },
                        headers={"Retry-After": str(window_seconds)},
                    )
                return
            except HTTPException:
                raise
            except Exception:
                logger.warning("Redis rate limiter error; falling back to in-memory bucket.")

        now = time.monotonic()
        cutoff = now - window_seconds
        bucket = self._buckets[key]
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            retry_after = max(1, int(window_seconds - (now - bucket[0])))
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "code": "RATE_LIMITED",
                    "message": "Too many requests. Please wait before retrying.",
                },
                headers={"Retry-After": str(retry_after)},
            )
        bucket.append(now)

    def reset(self) -> None:
        self._buckets.clear()


rate_limiter = SlidingWindowRateLimiter()


class AuthRateLimitScope(StrEnum):
    REGISTER = "register"
    LOGIN = "login"
    REFRESH = "refresh"


def check_auth_rate_limits(
    scope: AuthRateLimitScope, client_ip: str, email: str | None = None, *, multiplier: int = 1
) -> None:
    """Apply consistent per-IP and optional per-account sliding-window auth rate limits."""
    settings = get_settings()
    max_requests = settings.RATE_LIMIT_AUTH_MAX * multiplier
    rate_limiter.check(
        f"auth:{scope.value}:ip:{client_ip}",
        max_requests,
        settings.RATE_LIMIT_AUTH_WINDOW_SECONDS,
    )
    if email:
        rate_limiter.check(
            f"auth:{scope.value}:acct:{normalize_email(email)}",
            max_requests,
            settings.RATE_LIMIT_AUTH_WINDOW_SECONDS,
        )
