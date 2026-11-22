from functools import lru_cache
from typing import Literal

from pydantic import AnyHttpUrl, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration. No service-role credential is accepted by this service."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    environment: Literal["development", "test", "production"] = "development"
    supabase_url: AnyHttpUrl
    supabase_publishable_key: str = Field(min_length=20)
    supabase_jwks_url: AnyHttpUrl | None = None
    supabase_jwt_secret: str | None = Field(default=None, min_length=32)
    supabase_jwt_audience: str = "authenticated"
    caseops_bucket: str = "caseops-private"
    cors_allowed_origins: str = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173,https://caseopsescal-mgyhxzau.manus.space"
    csp_mode: Literal["report-only", "enforce"] = "report-only"
    csp_report_uri: str | None = None
    max_ciphertext_bytes: int = 10 * 1024 * 1024
    signed_url_ttl_seconds: int = 60

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip().rstrip("/") for origin in self.cors_allowed_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
