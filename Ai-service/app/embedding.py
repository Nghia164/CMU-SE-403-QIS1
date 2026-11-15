"""Pipeline sinh embedding cho tin đăng (B10): tin -> văn bản -> vector 768 chiều -> lưu qua Database Access Gateway
(`PUT /v1/listings/:id/embedding`) để Backend và AI Service tìm tin tương tự bằng pgvector.

Giống LLM, embedding đi qua một interface (`Embedder`) nên đổi model chỉ sửa adapter (QA-M1)."""
from __future__ import annotations

import hashlib
import math
import re
import time
import unicodedata
from typing import Callable, Protocol, Sequence

import httpx

from .adapters import GatewayError
from .core import AIError, ListingDoc, Settings

EMBED_DIM = 768  # phải bằng cột listings.embedding vector(768) và hằng embeddingDim của Gateway
MAX_TEXT_CHARS = 2000


def listing_text(doc: ListingDoc) -> str:
    """Văn bản đại diện cho tin: tiêu đề lặp lại (trọng số cao hơn) + danh mục, tình trạng, mô tả, hashtag."""
    parts = [doc.title, doc.title]
    if doc.category:
        parts.append(f"Danh mục: {doc.category}")
    if doc.condition:
        parts.append(f"Tình trạng: {doc.condition}")
    if doc.description:
        parts.append(doc.description)
    if doc.hashtags:
        parts.append(" ".join(doc.hashtags))
    return "\n".join(parts)[:MAX_TEXT_CHARS]


def l2_normalize(v: Sequence[float]) -> list[float]:
    n = math.sqrt(sum(x * x for x in v))
    return [x / n for x in v] if n else list(v)


class Embedder(Protocol):
    name: str

    def embed(self, text: str, *, query: bool = False) -> list[float]: ...


def _fold(text: str) -> list[str]:
    """Chữ thường, bỏ dấu tiếng Việt, tách từ: 'Xe đạp Asama' -> ['xe','dap','asama']."""
    t = unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.findall(r"[a-z0-9]+", t)


class FakeEmbedder:
    """Dùng cho dev và test: băm từ và cặp từ liền kề vào 768 ô rồi chuẩn hóa. Xác định (cùng văn bản, cùng vector) và
    tin có nhiều từ chung thì gần nhau, nên tìm tin tương tự chạy được mà không cần gọi Gemini."""

    name = "fake"

    def embed(self, text: str, *, query: bool = False) -> list[float]:
        v = [0.0] * EMBED_DIM
        toks = _fold(text)
        feats = toks + [a + "_" + b for a, b in zip(toks, toks[1:])]
        for f in feats:
            h = hashlib.sha256(f.encode()).digest()
            v[int.from_bytes(h[:4], "big") % EMBED_DIM] += 1.0 if int(h[4]) % 2 == 0 else -1.0
        return l2_normalize(v)


class GeminiEmbedder:
    """Gọi `models/{model}:embedContent` của Gemini, ép về 768 chiều rồi chuẩn hóa (số chiều khác mặc định không tự chuẩn hóa)."""

    name = "gemini"
    URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:embedContent"

    def __init__(self, api_key: str, model: str, http: httpx.Client | None = None, timeout: float = 20.0):
        self.key, self.model = api_key, model
        self.http = http or httpx.Client(timeout=timeout)

    def embed(self, text: str, *, query: bool = False) -> list[float]:
        body = {
            "model": f"models/{self.model}",
            "content": {"parts": [{"text": text}]},
            "taskType": "RETRIEVAL_QUERY" if query else "RETRIEVAL_DOCUMENT",
            "outputDimensionality": EMBED_DIM,
        }
        try:
            r = self.http.post(self.URL.format(model=self.model), headers={"x-goog-api-key": self.key}, json=body)
        except httpx.TimeoutException:
            raise AIError("embedding_failed", "Mô hình embedding phản hồi quá chậm.", 502, True)
        except httpx.HTTPError:
            raise AIError("embedding_failed", "Không kết nối được tới mô hình embedding.", 502, True)
        if r.status_code == 429:
            raise AIError("llm_rate_limited", "Đã hết hạn mức gọi mô hình.", 429, True)
        if r.status_code >= 500:
            raise AIError("embedding_failed", "Dịch vụ embedding đang lỗi.", 502, True)
        if r.status_code != 200:
            raise AIError("embedding_failed", f"Mô hình embedding từ chối yêu cầu ({r.status_code}).", 502, False)
        try:
            vals = [float(x) for x in r.json()["embedding"]["values"]]
        except (KeyError, TypeError, ValueError):
            raise AIError("embedding_failed", "Mô hình embedding trả dữ liệu không hợp lệ.", 502, True)
        return l2_normalize(vals)


def build_embedder(s: Settings) -> Embedder:
    if s.llm_provider == "gemini" and s.gemini_api_key:
        return GeminiEmbedder(s.gemini_api_key, s.embedding_model)
    return FakeEmbedder()


class EmbeddingPipeline:
    def __init__(self, embedder: Embedder, gateway, retries: int = 3, backoff: float = 1.0, sleep: Callable[[float], None] = time.sleep):
        self.embedder, self.gateway = embedder, gateway
        self.retries, self.backoff, self.sleep = max(1, retries), backoff, sleep

    def _embed(self, text: str) -> list[float]:
        vec: list[float] = []
        for attempt in range(self.retries):
            try:
                vec = self.embedder.embed(text)
                break
            except AIError as e:
                if not e.retryable or attempt == self.retries - 1:
                    raise
                self.sleep(self.backoff * (2**attempt))
        if len(vec) != EMBED_DIM or any(math.isnan(x) or math.isinf(x) for x in vec):
            raise AIError("embedding_failed", f"Vector phải có đúng {EMBED_DIM} số hữu hạn.", 502, False)
        return vec

    def index(self, doc: ListingDoc, trace_id: str = "") -> int:
        """Sinh embedding cho một tin và lưu qua Gateway. Trả số chiều."""
        if not getattr(self.gateway, "enabled", False):
            raise AIError("not_ready", "Chưa cấu hình Gateway nên chưa lưu được embedding.", 503, True)
        vec = self._embed(listing_text(doc))
        try:
            self.gateway.set_embedding(doc.listing_id, [round(x, 6) for x in vec], trace_id)
        except GatewayError as e:
            if e.status == 404:
                raise AIError("not_found", "Tin không tồn tại.", 404, False)
            raise AIError("gateway_unavailable", "Chưa lưu được embedding qua Gateway.", 503, True)
        return len(vec)

    def backfill(self, limit: int, trace_id: str = "") -> dict:
        """Sinh embedding cho các tin đang thiếu (tin đăng trước khi có pipeline, hoặc lần gọi trước thất bại)."""
        if not getattr(self.gateway, "enabled", False):
            raise AIError("not_ready", "Chưa cấu hình Gateway nên chưa lưu được embedding.", 503, True)
        try:
            pending = self.gateway.pending_embeddings(limit, trace_id)
        except GatewayError:
            raise AIError("gateway_unavailable", "Không đọc được danh sách tin từ Gateway.", 503, True)
        done, failed = 0, []
        for row in pending:
            try:
                doc = ListingDoc(
                    listing_id=row["id"], title=row.get("title") or "(không tiêu đề)", description=row.get("description") or "",
                    category=row.get("category") or "", condition=row.get("condition") or "", hashtags=row.get("hashtags") or [],
                )
                self.index(doc, trace_id)
                done += 1
            except (AIError, ValueError, KeyError):
                failed.append(str(row.get("id", "?")))
        return {"processed": done, "failed": len(failed), "failed_ids": failed[:20], "fetched": len(pending)}
