"""Cổng ra ngoài của AI Service: kho ảnh (R2/S3), Database Access Gateway, cache.

AI Service KHÔNG có chuỗi kết nối CSDL; mọi dữ liệu đi qua Gateway (docs/BACKUP.md)."""
from __future__ import annotations

import hashlib
import json
import time
from typing import Any, Protocol
from urllib.parse import quote

import httpx

from .core import AIError, PriceSample, PriceStats, Settings
from .llm import ImagePart


# ------------------------------------------------------------------ kho ảnh
def sniff_mime(b: bytes) -> str | None:
    if b[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP":
        return "image/webp"
    return None


def valid_key(key: str) -> bool:
    return bool(key) and len(key) <= 300 and ".." not in key and not key.startswith("/") and "\\" not in key


class ImageStore(Protocol):
    def get(self, key: str) -> bytes: ...


class FakeStore:
    def __init__(self, files: dict[str, bytes] | None = None):
        self.files = files or {}

    def get(self, key: str) -> bytes:
        if key not in self.files:
            raise AIError("invalid_images", "Không tìm thấy ảnh.", 422)
        return self.files[key]


class S3Store:
    """Đọc ảnh từ Cloudflare R2 (API tương thích S3)."""

    def __init__(self, s: Settings):
        import boto3  # nạp trễ để test không cần boto3

        endpoint = s.s3_endpoint or f"https://{s.r2_account_id}.r2.cloudflarestorage.com"
        self.bucket = s.r2_bucket
        self.max = s.max_image_bytes
        self.cl = boto3.client(
            "s3", endpoint_url=endpoint, aws_access_key_id=s.r2_access_key_id,
            aws_secret_access_key=s.r2_secret_access_key, region_name="auto",
        )

    def get(self, key: str) -> bytes:
        try:
            o = self.cl.get_object(Bucket=self.bucket, Key=key)
            if o.get("ContentLength", 0) > self.max:
                raise AIError("invalid_images", "Ảnh quá lớn.", 422)
            return o["Body"].read(self.max + 1)
        except AIError:
            raise
        except Exception:
            raise AIError("invalid_images", "Không đọc được ảnh.", 422)


def build_store(s: Settings) -> ImageStore:
    if s.r2_bucket:
        return S3Store(s)
    return FakeStore()


def load_images(store: ImageStore, keys: list[str], max_bytes: int) -> list[ImagePart]:
    out: list[ImagePart] = []
    for k in keys:
        if not valid_key(k):
            raise AIError("invalid_images", "Khóa ảnh không hợp lệ.", 422)
        data = store.get(k)
        if len(data) > max_bytes:
            raise AIError("invalid_images", "Ảnh quá lớn.", 422)
        mime = sniff_mime(data)  # kiểm tra theo nội dung thật, không theo phần mở rộng
        if not mime:
            raise AIError("invalid_images", "Chỉ nhận ảnh JPEG, PNG, WEBP.", 422)
        out.append(ImagePart(data, mime))
    return out


# ------------------------------------------------------------------ Gateway
class GatewayError(Exception):
    def __init__(self, message: str = "", status: int = 0):
        super().__init__(message)
        self.status = status


class GatewayClient:
    def __init__(self, url: str, token: str, http: httpx.Client | None = None):
        self.url, self.token = url.rstrip("/"), token
        self.http = http or httpx.Client(timeout=8.0)

    def _req(self, method: str, path: str, trace_id: str = "", **kw) -> Any:
        h = {"Authorization": f"Bearer {self.token}"}
        if trace_id:
            h["X-Trace-Id"] = trace_id
        try:
            r = self.http.request(method, self.url + path, headers=h, **kw)
        except httpx.HTTPError as e:
            raise GatewayError(f"không kết nối được Gateway: {e.__class__.__name__}")
        if r.status_code >= 400:
            raise GatewayError(f"Gateway trả {r.status_code}", r.status_code)
        return r.json() if r.content else None

    enabled = True

    def price_stats(self, category: str, q: str, trace_id: str = "") -> PriceStats:
        d = self._req("GET", "/v1/price-stats", trace_id, params={"category": category, "q": q}) or {}
        return PriceStats(**{k: d.get(k) for k in ("count", "min", "p25", "median", "p75", "max")} | {"count": d.get("count") or 0})

    def add_comparables(self, job_id: str, items: list[PriceSample], trace_id: str = "") -> None:
        if job_id and items:
            body = {"ai_job_id": job_id, "items": [i.model_dump() for i in items[:50]]}
            self._req("POST", "/v1/comparables", trace_id, json=body)

    def add_suggestion(self, job_id: str, suggested: dict, trace_id: str = "") -> None:
        if job_id:
            self._req("POST", "/v1/suggestions", trace_id, json={"ai_job_id": job_id, "suggested": suggested})

    def set_embedding(self, listing_id: str, vector: list[float], trace_id: str = "") -> None:
        self._req("PUT", f"/v1/listings/{quote(listing_id, safe='')}/embedding", trace_id, json={"embedding": vector})

    def pending_embeddings(self, limit: int, trace_id: str = "") -> list[dict]:
        d = self._req("GET", "/v1/listings/pending-embedding", trace_id, params={"limit": limit}) or {}
        return d.get("items") or []

    def health(self) -> str:
        try:
            r = self.http.get(self.url + "/healthz")
            return "ok" if r.status_code == 200 else "down"
        except httpx.HTTPError:
            return "down"


class NullGateway:
    enabled = False

    def price_stats(self, category: str, q: str, trace_id: str = "") -> PriceStats:
        raise GatewayError("Gateway chưa cấu hình")

    def add_comparables(self, *a, **k) -> None:
        return None

    def add_suggestion(self, *a, **k) -> None:
        return None

    def set_embedding(self, *a, **k) -> None:
        raise GatewayError("Gateway chưa cấu hình")

    def pending_embeddings(self, *a, **k) -> list[dict]:
        raise GatewayError("Gateway chưa cấu hình")

    def health(self) -> str:
        return "disabled"


def build_gateway(s: Settings):
    return GatewayClient(s.gateway_url, s.gateway_token) if s.gateway_url else NullGateway()


# ------------------------------------------------------------------ cache
class Cache(Protocol):
    def get(self, key: str) -> str | None: ...
    def set(self, key: str, value: str, ttl: int) -> None: ...


class MemoryCache:
    def __init__(self, now=time.monotonic):
        self._d: dict[str, tuple[float, str]] = {}
        self._now = now

    def get(self, key: str) -> str | None:
        v = self._d.get(key)
        if not v or v[0] < self._now():
            self._d.pop(key, None)
            return None
        return v[1]

    def set(self, key: str, value: str, ttl: int) -> None:
        self._d[key] = (self._now() + ttl, value)


class RedisCache:
    def __init__(self, url: str):
        import redis

        self.r = redis.Redis.from_url(url, socket_timeout=2)

    def get(self, key: str) -> str | None:
        try:
            v = self.r.get("ai:" + key)
            return v.decode() if v else None
        except Exception:
            return None  # cache hỏng không được làm hỏng gợi ý

    def set(self, key: str, value: str, ttl: int) -> None:
        try:
            self.r.set("ai:" + key, value, ex=ttl)
        except Exception:
            pass


def build_cache(s: Settings) -> Cache:
    return RedisCache(s.redis_url) if s.redis_url else MemoryCache()


def cache_key(images: list[ImagePart], hint: str, category: str, condition: str) -> str:
    h = hashlib.sha256()
    for i in images:
        h.update(hashlib.sha256(i.data).digest())
    h.update(json.dumps([hint, category, condition], ensure_ascii=False).encode())
    return "suggest:" + h.hexdigest()
