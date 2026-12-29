from functools import lru_cache
from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

MIN_SECRET_LENGTH = 32
DISALLOWED_SECRET_PLACEHOLDERS = (
    "replace-with",
    "change-me",
    "placeholder",
    "dev-insecure",
    "dev-cron",
)
PASSWORD_MIN = 8
PASSWORD_MAX = 128
FREE_PLAN_ITEM_LIMIT = 5


def normalize_async_database_url(url: str) -> str:
    """Normalize Render postgres:// or postgresql:// URLs to postgresql+asyncpg://."""
    if url.startswith("postgres://"):
        return "postgresql+asyncpg://" + url[len("postgres://") :]
    if url.startswith("postgresql://") and "+asyncpg" not in url:
        return "postgresql+asyncpg://" + url[len("postgresql://") :]
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    ENV: str = "development"
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/clearline_saas"
    JWT_SECRET: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14
    CRON_SECRET: str = ""

    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"
    FRONTEND_URL: str = "http://localhost:3000"

    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"
    REFRESH_COOKIE_NAME: str = "clearline_refresh"

    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_BYTES: int = 10 * 1024 * 1024  # 10 MB

    STORAGE_BACKEND: Literal["auto", "s3", "db", "local"] = "auto"
    S3_BUCKET: str = ""
    S3_ENDPOINT_URL: str = ""
    S3_ACCESS_KEY_ID: str = ""
    S3_SECRET_ACCESS_KEY: str = ""
    S3_REGION: str = "auto"

    REDIS_URL: str = ""

    RATE_LIMIT_AUTH_MAX: int = 25
    RATE_LIMIT_AUTH_WINDOW_SECONDS: int = 60
    RATE_LIMIT_UPLOAD_MAX: int = 20
    RATE_LIMIT_UPLOAD_WINDOW_SECONDS: int = 60

    FREE_PLAN_ITEM_LIMIT: int = FREE_PLAN_ITEM_LIMIT
    PASSWORD_MIN: int = PASSWORD_MIN
    PASSWORD_MAX: int = PASSWORD_MAX

    STRIPE_TEST_MODE: bool = True
    STRIPE_SECRET_KEY: str = ""
    STRIPE_WEBHOOK_SECRET: str = ""
    STRIPE_PRICE_PERSONAL_MONTHLY: str = ""
    STRIPE_PRICE_PERSONAL_ANNUAL: str = ""
    STRIPE_PRICE_HOUSEHOLD_MONTHLY: str = ""
    STRIPE_PRICE_HOUSEHOLD_ANNUAL: str = ""

    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = "alerts@clearline.example"

    @field_validator("DATABASE_URL")
    @classmethod
    def _normalize_db_url(cls, value: str) -> str:
        return normalize_async_database_url(value)

    @model_validator(mode="after")
    def _validate_production_secrets(self) -> "Settings":
        if self.ENV.lower() == "production":
            for field_name in ("JWT_SECRET", "CRON_SECRET"):
                secret = (getattr(self, field_name) or "").strip()
                lowered = secret.lower()
                if (
                    not secret
                    or len(secret) < MIN_SECRET_LENGTH
                    or any(marker in lowered for marker in DISALLOWED_SECRET_PLACEHOLDERS)
                ):
                    raise ValueError(
                        f"{field_name} must be at least {MIN_SECRET_LENGTH} characters and must not use placeholder values when ENV=production."
                    )
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]
        # Never allow wildcard origin when credentials are enabled.
        return [o for o in origins if o != "*"]

    @property
    def async_database_url(self) -> str:
        return normalize_async_database_url(self.DATABASE_URL)

    @property
    def is_production(self) -> bool:
        return self.ENV.lower() == "production"

    @property
    def s3_configured(self) -> bool:
        return bool(
            self.S3_BUCKET
            and self.S3_ENDPOINT_URL
            and self.S3_ACCESS_KEY_ID
            and self.S3_SECRET_ACCESS_KEY
        )

    @property
    def effective_storage_backend(self) -> Literal["s3", "db", "local"]:
        if self.STORAGE_BACKEND == "local":
            if self.is_production:
                raise RuntimeError("Local ephemeral receipt storage is forbidden in production.")
            return "local"
        if self.STORAGE_BACKEND == "s3":
            return "s3"
        if self.STORAGE_BACKEND == "db":
            return "db"
        if self.s3_configured:
            return "s3"
        return "db"


@lru_cache
def get_settings() -> Settings:
    return Settings()
