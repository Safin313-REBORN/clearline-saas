import hashlib
import hmac
import io
import logging
import secrets
import time
import uuid
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import HTTPException, status
from PIL import Image, UnidentifiedImageError

from app.config import get_settings

logger = logging.getLogger("clearline.security")

# Hard limit against decompression-bomb images (DEF-10 mitigation).
Image.MAX_IMAGE_PIXELS = 25_000_000
MAX_IMAGE_DIMENSION = 8192

# Argon2id with OWASP-recommended parameters
_ph = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=4)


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


# Magic-byte validation for receipt/evidence uploads (PNG, JPEG, PDF only).
def validate_receipt_bytes(data: bytes, max_bytes: int) -> tuple[str, str]:
    """
    Validates raw uploaded bytes against strict magic-byte signatures.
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
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        _verify_image_integrity(data, expected_format="PNG")
        return "image/png", ".png"
    if data.startswith(b"\xff\xd8\xff"):
        _verify_image_integrity(data, expected_format="JPEG")
        return "image/jpeg", ".jpg"
    if data.startswith(b"%PDF-"):
        return "application/pdf", ".pdf"

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={
            "code": "INVALID_FILE_TYPE",
            "message": "Only genuine PNG, JPEG, and PDF files are accepted.",
        },
    )


def _verify_image_integrity(data: bytes, expected_format: str) -> None:
    """Decode image metadata with Pillow under strict pixel/dimension caps."""
    try:
        with Image.open(io.BytesIO(data)) as img:
            if (img.format or "").upper() != expected_format:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "INVALID_IMAGE",
                        "message": f"Image payload does not match expected {expected_format} format.",
                    },
                )
            width, height = img.size
            if width <= 0 or height <= 0 or max(width, height) > MAX_IMAGE_DIMENSION:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail={
                        "code": "IMAGE_DIMENSIONS_EXCEEDED",
                        "message": f"Image dimensions must not exceed {MAX_IMAGE_DIMENSION}px per side.",
                    },
                )
            img.verify()
    except HTTPException:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "INVALID_IMAGE",
                "message": "Uploaded image is corrupted or exceeds safe decoding limits.",
            },
        ) from exc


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


def check_auth_rate_limits(
    scope: str, client_ip: str, email: str | None = None, *, multiplier: int = 1
) -> None:
    """Apply consistent per-IP and optional per-account sliding-window auth rate limits."""
    settings = get_settings()
    max_requests = settings.RATE_LIMIT_AUTH_MAX * multiplier
    rate_limiter.check(
        f"auth:{scope}:ip:{client_ip}",
        max_requests,
        settings.RATE_LIMIT_AUTH_WINDOW_SECONDS,
    )
    if email:
        rate_limiter.check(
            f"auth:{scope}:acct:{email.strip().lower()}",
            max_requests,
            settings.RATE_LIMIT_AUTH_WINDOW_SECONDS,
        )
