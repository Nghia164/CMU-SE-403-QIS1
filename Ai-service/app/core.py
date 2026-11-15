"""Cấu hình, lỗi chuẩn và schema dùng chung của AI Service (hợp đồng: docs/AI-CONTRACT.md)."""
from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel, Field, field_validator

CATEGORIES = ("dien-tu", "xe", "nha", "thoi-trang", "sach", "khac")
WEARS = ("Mới", "Như mới", "Tốt", "Khá", "Cũ")
STEP_LABELS = ("Nhận diện sản phẩm", "Tìm giá tham khảo", "Định giá", "Soạn nội dung tin")


# ------------------------------------------------------------------ lỗi
class AIError(Exception):
    """Lỗi có mã chuẩn; `retryable` cho Backend biết có nên thử lại."""

    def __init__(self, code: str, message: str, status: int = 500, retryable: bool = False):
        super().__init__(message)
        self.code, self.message, self.status, self.retryable = code, message, status, retryable


# ------------------------------------------------------------------ cấu hình
def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, default))
    except ValueError:
        return default


def _float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, default))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    token: str = ""
    allow_no_auth: bool = False
    llm_provider: str = "fake"  # gemini | fake
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gateway_url: str = ""
    gateway_token: str = ""
    r2_account_id: str = ""
    r2_access_key_id: str = ""
    r2_secret_access_key: str = ""
    r2_bucket: str = ""
    s3_endpoint: str = ""
    redis_url: str = ""
    cache_ttl: int = 86400
    max_image_bytes: int = 5 * 1024 * 1024
    llm_retries: int = 3
    llm_backoff: float = 1.0
    deadline_seconds: float = 55.0
    price_seed_file: str = ""
    embedding_model: str = "gemini-embedding-001"
    job_workers: int = 4

    @classmethod
    def from_env(cls) -> "Settings":
        g = os.getenv
        return cls(
            token=g("AI_SERVICE_TOKEN", ""),
            allow_no_auth=g("AI_ALLOW_NO_AUTH", "").lower() == "true",
            llm_provider=(g("LLM_PROVIDER") or ("gemini" if g("GEMINI_API_KEY") else "fake")).lower(),
            gemini_api_key=g("GEMINI_API_KEY", ""),
            gemini_model=g("GEMINI_MODEL", "gemini-2.5-flash"),
            gateway_url=g("GATEWAY_URL", "").rstrip("/"),
            gateway_token=g("GATEWAY_TOKEN", ""),
            r2_account_id=g("R2_ACCOUNT_ID", ""),
            r2_access_key_id=g("R2_ACCESS_KEY_ID", ""),
            r2_secret_access_key=g("R2_SECRET_ACCESS_KEY", ""),
            r2_bucket=g("R2_BUCKET", ""),
            s3_endpoint=g("S3_ENDPOINT", ""),
            redis_url=g("REDIS_URL", ""),
            cache_ttl=_int("CACHE_TTL_SECONDS", 86400),
            max_image_bytes=_int("MAX_IMAGE_BYTES", 5 * 1024 * 1024),
            llm_retries=_int("LLM_RETRIES", 3),
            llm_backoff=_float("LLM_BACKOFF_SECONDS", 1.0),
            deadline_seconds=_float("DEADLINE_SECONDS", 55.0),
            price_seed_file=g("PRICE_SEED_FILE", ""),
            embedding_model=g("EMBEDDING_MODEL", "gemini-embedding-001"),
            job_workers=_int("JOB_WORKERS", 4),
        )

    def validate(self) -> None:
        """Dừng sớm khi cấu hình nguy hiểm hoặc thiếu."""
        if not self.token and not self.allow_no_auth:
            raise ValueError("Thiếu AI_SERVICE_TOKEN (hoặc đặt AI_ALLOW_NO_AUTH=true chỉ khi dev).")
        if self.token and len(self.token) < 32:
            raise ValueError("AI_SERVICE_TOKEN phải dài ít nhất 32 ký tự.")
        if self.llm_provider == "gemini" and not self.gemini_api_key:
            raise ValueError("LLM_PROVIDER=gemini nhưng thiếu GEMINI_API_KEY.")
        if self.llm_provider not in ("gemini", "fake"):
            raise ValueError("LLM_PROVIDER chỉ nhận gemini hoặc fake.")


# ------------------------------------------------------------------ schema
class SuggestRequest(BaseModel):
    image_keys: list[str] = Field(min_length=1, max_length=5)
    hint: str = Field(default="", max_length=200)
    category: str = Field(default="", max_length=40)
    condition: str = Field(default="", max_length=20)

    @field_validator("category")
    @classmethod
    def _cat(cls, v: str) -> str:
        if v and v not in CATEGORIES:
            raise ValueError("category không hợp lệ")
        return v

    @field_validator("condition")
    @classmethod
    def _cond(cls, v: str) -> str:
        if v and v not in WEARS:
            raise ValueError("condition không hợp lệ")
        return v


class ListingDoc(BaseModel):
    """Tin đăng cần sinh embedding (B10). Backend gửi sau khi đăng hoặc sửa tin."""

    listing_id: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=2000)
    category: str = Field(default="", max_length=40)
    condition: str = Field(default="", max_length=20)
    hashtags: list[str] = Field(default_factory=list, max_length=20)


class Product(BaseModel):
    name: str
    category: str = "khac"
    brand: str = ""
    model: str = ""
    wear: str = "Tốt"
    confidence: int = Field(default=60, ge=0, le=100)


class PriceSample(BaseModel):
    source: str
    title: str
    price: int
    condition: str = ""


class PriceStats(BaseModel):
    count: int = 0
    min: float | None = None
    p25: float | None = None
    median: float | None = None
    p75: float | None = None
    max: float | None = None


class SuggestResponse(BaseModel):
    titles: list[str]
    descriptions: list[str]
    hashtags: list[str]
    price_quick: int
    price_optimal: int
    confidence: int
    basis: str
    sources: list[PriceSample]
    product: Product
    post_time: str
    warnings: list[str] = []
    trace_id: str = ""
    cached: bool = False


class RegenerateRequest(BaseModel):
    product: Product
    price_optimal: int = Field(default=0, ge=0)
    variant: int = Field(default=1, ge=1, le=20)


class ContentResponse(BaseModel):
    titles: list[str]
    descriptions: list[str]
    hashtags: list[str]
    post_time: str
    trace_id: str = ""


class StepState(BaseModel):
    label: str
    status: Literal["pending", "running", "done", "error"] = "pending"


class JobState(BaseModel):
    id: str
    status: Literal["QUEUED", "RUNNING", "SUCCEEDED", "FAILED"] = "QUEUED"
    progress: int = 0
    steps: list[StepState] = []
    result: SuggestResponse | None = None
    error: dict | None = None


def fmt_vnd(n: float | int) -> str:
    return f"{int(round(n)):,}".replace(",", ".") + " ₫"
