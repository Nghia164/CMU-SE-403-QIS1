"""Các agent của pipeline. Mỗi agent cài interface `Agent` và đăng ký vào Orchestrator (QA-M3).

Mọi đầu ra chỉ là ĐỀ XUẤT; không có agent nào đăng tin hay đổi giá thay người bán."""
from __future__ import annotations

import csv
import logging
import re
import statistics
import threading
import time
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Protocol

from pydantic import BaseModel, Field, field_validator

from .adapters import GatewayError
from .core import (CATEGORIES, WEARS, PriceSample, PriceStats, Product, SuggestRequest, fmt_vnd)
from .llm import ImagePart, LLMProvider, generate_validated

DEFAULT_POST_TIME = "Tối 19:00 đến 21:30, thứ Sáu hoặc cuối tuần"
WEAR_FACTOR = {"Mới": 1.10, "Như mới": 1.05, "Tốt": 1.00, "Khá": 0.92, "Cũ": 0.82}


@dataclass
class Research:
    samples: list[PriceSample] = field(default_factory=list)  # mẫu giá thật từ nguồn bổ sung
    stats: PriceStats | None = None  # thống kê tin trong nền tảng (qua Gateway)
    evidence: list[PriceSample] = field(default_factory=list)  # bằng chứng hiển thị cho người bán


@dataclass
class Pricing:
    quick: int = 0
    optimal: int = 0
    confidence: int = 0
    basis: str = ""


@dataclass
class Content:
    titles: list[str] = field(default_factory=list)
    descriptions: list[str] = field(default_factory=list)
    hashtags: list[str] = field(default_factory=list)
    post_time: str = DEFAULT_POST_TIME


@dataclass
class Context:
    req: SuggestRequest | None
    trace_id: str = ""
    job_id: str = ""
    images: list[ImagePart] = field(default_factory=list)
    variant: int = 1
    product: Product | None = None
    research: Research | None = None
    pricing: Pricing | None = None
    content: Content | None = None
    warnings: list[str] = field(default_factory=list)
    deadline: float | None = None  # time.monotonic() của hạn chót cả pipeline; agent gọi LLM phải tôn trọng


class Agent(Protocol):
    name: str
    label: str  # nhãn bước hiển thị cho người bán
    critical: bool  # True: lỗi thì dừng cả pipeline; False: hạ cấp có kiểm soát

    def run(self, ctx: Context) -> None: ...


# ------------------------------------------------------------------ 1. Vision
class VisionOut(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    category: str = "khac"
    brand: str = ""
    model: str = ""
    wear: str = "Tốt"
    confidence: int = Field(default=60, ge=0, le=100)

    @field_validator("category")
    @classmethod
    def _c(cls, v: str) -> str:
        return v if v in CATEGORIES else "khac"

    @field_validator("wear")
    @classmethod
    def _w(cls, v: str) -> str:
        return v if v in WEARS else "Tốt"


VISION_PROMPT = """[TASK:vision]
Bạn là chuyên gia thẩm định đồ cũ. Xem các ảnh và nhận diện sản phẩm. Chỉ mô tả điều nhìn thấy, không bịa thông số.
Trả về DUY NHẤT một JSON:
{{"name": "tên sản phẩm ngắn gọn bằng tiếng Việt", "category": "một trong {cats}", "brand": "thương hiệu hoặc chuỗi rỗng",
 "model": "đời/model hoặc chuỗi rỗng", "wear": "một trong {wears} (mức độ hao mòn)", "confidence": số nguyên 0-100}}
Gợi ý của người bán (có thể rỗng): {hint}"""


class VisionAgent:
    name, label, critical = "vision", "Nhận diện sản phẩm", True

    def __init__(self, llm: LLMProvider, retries: int = 3, backoff: float = 1.0, sleep=None):
        self.llm, self.retries, self.backoff = llm, retries, backoff
        self.sleep = sleep

    def run(self, ctx: Context) -> None:
        req = ctx.req
        assert req is not None
        kw = {"sleep": self.sleep} if self.sleep else {}
        out = generate_validated(
            self.llm,
            VISION_PROMPT.format(cats=", ".join(CATEGORIES), wears=", ".join(WEARS), hint=req.hint or "(không có)"),
            VisionOut, ctx.images, retries=self.retries, backoff=self.backoff, deadline=ctx.deadline, **kw,
        )
        p = Product(**out.model_dump())
        # Người bán đã sửa thông tin nhận diện (UC.09): ưu tiên bản của người bán, độ tin cậy là 100.
        if req.hint:
            p.name = req.hint
        if req.category:
            p.category = req.category
        if req.condition:
            p.wear = req.condition
        if req.hint and req.category and req.condition:
            p.confidence = 100
        elif p.confidence < 50:
            ctx.warnings.append("vision_low_confidence")
        ctx.product = p


# ------------------------------------------------------------------ 2. Price research
# Cách một nguồn giá lấy được dữ liệu. Chỉ các loại dưới đây được đăng ký (BC-7, docs/PRICE-SOURCES.md):
#   own_data           dữ liệu của chính nền tảng (qua Gateway), không cần điều khoản ngoài
#   manual_survey      nhóm tự khảo sát và ghi tay, có nguồn và ngày thu thập
#   official_api       API chính thức do bên cung cấp công bố, đã đọc và tuân điều khoản
#   written_permission không có API nhưng đã có văn bản cho phép của chủ nguồn
# Cào trang web (scraping) KHÔNG phải một loại hợp lệ: không nguồn nào được khai báo như vậy.
SOURCE_ACCESS = {"own_data", "manual_survey", "official_api", "written_permission"}


class SourcePolicyError(ValueError):
    """Nguồn giá không đáp ứng chính sách nguồn (thiếu khai báo loại truy cập hoặc dẫn chiếu điều khoản)."""


class PriceSourceAdapter(Protocol):
    """Nguồn giá bổ sung. Phải khai báo `access`, `terms_ref` và `min_interval`; PriceResearchAgent từ chối nguồn thiếu khai báo."""

    name: str
    access: str  # một giá trị trong SOURCE_ACCESS
    terms_ref: str  # mục trong docs/PRICE-SOURCES.md (và điều khoản hoặc văn bản cho phép) làm căn cứ
    min_interval: float  # giây tối thiểu giữa hai lần gọi nguồn này (0 = không giới hạn, chỉ hợp lý với dữ liệu cục bộ)

    def fetch(self, product: Product) -> list[PriceSample]: ...


def validate_source(src) -> None:
    access = getattr(src, "access", "")
    if access not in SOURCE_ACCESS:
        raise SourcePolicyError(f"Nguồn giá '{getattr(src, 'name', '?')}' phải khai báo access thuộc {sorted(SOURCE_ACCESS)}.")
    if not getattr(src, "terms_ref", ""):
        raise SourcePolicyError(f"Nguồn giá '{src.name}' thiếu terms_ref (dẫn tới docs/PRICE-SOURCES.md).")
    interval = getattr(src, "min_interval", None)
    if not isinstance(interval, (int, float)) or interval < 0:
        raise SourcePolicyError(f"Nguồn giá '{src.name}' thiếu min_interval hợp lệ.")
    if access in ("official_api", "written_permission") and interval <= 0:
        raise SourcePolicyError(f"Nguồn ngoài '{src.name}' phải có min_interval > 0 (giới hạn tần suất).")


class CsvReferenceSource:
    """Bảng giá tham khảo do nhóm tự khảo sát và quản lý. Không cào dữ liệu.

    Cột bắt buộc: category, keywords, condition, price. Cột tùy chọn: `source` (ví dụ "Khảo sát nhóm, cửa hàng X") và
    `collected_on` (YYYY-MM-DD). Dòng có `collected_on` cũ hơn `max_age_days` bị bỏ qua vì giá đồ cũ đổi nhanh."""

    name = "Dữ liệu tham khảo"
    access = "manual_survey"
    terms_ref = "docs/PRICE-SOURCES.md#2-bảng-khảo-sát-của-nhóm"
    min_interval = 0.0  # dữ liệu cục bộ trong bộ nhớ

    def __init__(self, path: str, max_age_days: int = 365, today: date | None = None):
        self.rows: list[dict] = []
        self.max_age = timedelta(days=max_age_days)
        self.today = today or date.today()
        if path:
            with open(path, encoding="utf-8", newline="") as f:
                self.rows = list(csv.DictReader(f))
        self.undated = sum(1 for r in self.rows if not (r.get("collected_on") or "").strip())
        if self.undated:
            logging.getLogger("ai").warning("%d/%d dòng giá tham khảo chưa có collected_on (chưa kiểm chứng được độ mới)", self.undated, len(self.rows))

    def _fresh(self, row: dict) -> bool:
        raw = (row.get("collected_on") or "").strip()
        if not raw:
            return True
        try:
            return self.today - date.fromisoformat(raw) <= self.max_age
        except ValueError:
            return False  # ngày sai định dạng thì không tin

    def fetch(self, product: Product) -> list[PriceSample]:
        words = [w for w in re.split(r"\W+", f"{product.name} {product.brand} {product.model}".lower()) if len(w) > 1]
        out: list[PriceSample] = []
        for r in self.rows:
            if r["category"] != product.category or not self._fresh(r):
                continue
            kws = r["keywords"].lower().split()
            if words and kws and all(k in words or any(k in w for w in words) for k in kws):
                label = (r.get("source") or "").strip() or self.name
                out.append(PriceSample(source=label, title=r["keywords"], price=int(r["price"]), condition=r.get("condition", "")))
        return out


class PriceResearchAgent:
    name, label, critical = "price_research", "Tìm giá tham khảo", False

    def __init__(self, gateway, sources: list[PriceSourceAdapter] | None = None, clock=None, sleep=None):
        self.gateway, self.sources = gateway, list(sources or [])
        for src in self.sources:
            validate_source(src)  # BC-7: nguồn không khai báo hợp lệ thì không đăng ký được
        self._clock, self._sleep = clock or time.monotonic, sleep or time.sleep
        self._last: dict[str, float] = {}  # lần gọi gần nhất của từng nguồn, để giãn cách theo min_interval
        self._lock = threading.Lock()

    def _throttle(self, src) -> None:
        wait = 0.0
        with self._lock:
            now = self._clock()
            last = self._last.get(src.name)
            if last is not None and src.min_interval > 0:
                wait = max(0.0, last + src.min_interval - now)
            self._last[src.name] = now + wait
        if wait:
            self._sleep(wait)

    def run(self, ctx: Context) -> None:
        p = ctx.product
        assert p is not None
        res = Research()
        query = " ".join(x for x in (p.brand, p.model) if x).strip() or p.name
        try:
            stats = self.gateway.price_stats(p.category, query, ctx.trace_id)
            if stats.count < 3 and query != p.name:
                stats = self.gateway.price_stats(p.category, p.name, ctx.trace_id)
            if stats.count and stats.median:
                res.stats = stats
                res.evidence += [
                    PriceSample(source="MASM", title=f"Tin giá thấp (25%), trên {stats.count} tin tương tự", price=int(stats.p25 or stats.median)),
                    PriceSample(source="MASM", title="Giá trung vị các tin tương tự", price=int(stats.median)),
                    PriceSample(source="MASM", title="Tin giá cao (75%)", price=int(stats.p75 or stats.median)),
                ]
        except GatewayError:
            ctx.warnings.append("source_unavailable:gateway")  # QA-A2: bỏ qua nguồn lỗi, dùng nguồn còn lại
        for src in self.sources:
            try:
                self._throttle(src)
                got = src.fetch(p)
                res.samples += got
            except Exception:
                ctx.warnings.append(f"source_unavailable:{src.name}")
        seen: set[tuple] = set()
        uniq: list[PriceSample] = []
        for s in res.samples:  # loại tin trùng
            k = (s.source, s.title, s.price)
            if k not in seen:
                seen.add(k)
                uniq.append(s)
        res.samples = uniq
        res.evidence += uniq[:7]
        ctx.research = res


# ------------------------------------------------------------------ 3. Pricing
def quantile(sorted_vals: list[float], q: float) -> float:
    if len(sorted_vals) == 1:
        return sorted_vals[0]
    pos = (len(sorted_vals) - 1) * q
    lo = int(pos)
    hi = min(lo + 1, len(sorted_vals) - 1)
    return sorted_vals[lo] + (sorted_vals[hi] - sorted_vals[lo]) * (pos - lo)


def remove_outliers(vals: list[float]) -> list[float]:
    """Loại giá bất thường theo quy tắc IQR (cần từ 4 mẫu)."""
    if len(vals) < 4:
        return vals
    s = sorted(vals)
    q1, q3 = quantile(s, 0.25), quantile(s, 0.75)
    iqr = q3 - q1
    kept = [v for v in s if q1 - 1.5 * iqr <= v <= q3 + 1.5 * iqr]
    return kept or s


def _round_price(v: float, ref: float) -> int:
    step = 10_000 if ref >= 1_000_000 else 1_000 if ref >= 100_000 else 100
    return max(step, int(round(v / step)) * step)


def compute_pricing(research: Research | None, product: Product) -> tuple[Pricing, list[str]]:
    """Tính hai khoảng giá và độ tin cậy. Thiếu dữ liệu thì KHÔNG bịa số."""
    warnings: list[str] = []
    points: list[tuple[int, float, float, float]] = []  # (số mẫu, p25, trung vị, p75)
    sources: set[str] = set()
    if research and research.stats and research.stats.median:
        s = research.stats
        points.append((s.count, s.p25 or s.median, s.median, s.p75 or s.median))
        sources.add("MASM")
    if research and research.samples:
        norm = remove_outliers([s.price / WEAR_FACTOR.get(s.condition, 1.0) for s in research.samples])
        srt = sorted(norm)
        if len(srt) >= 4:
            points.append((len(srt), quantile(srt, 0.25), quantile(srt, 0.5), quantile(srt, 0.75)))
        else:
            points.append((len(srt), srt[0], statistics.median(srt), srt[-1]))
        sources |= {s.source for s in research.samples}
    total = sum(p[0] for p in points)
    if total == 0:
        warnings += ["insufficient_data"]
        return Pricing(0, 0, 0, "Chưa đủ dữ liệu giá tương tự để đề xuất. Bạn hãy tự nhập giá."), warnings

    low = sum(p[0] * p[1] for p in points) / total
    mid = sum(p[0] * p[2] for p in points) / total
    high = sum(p[0] * p[3] for p in points) / total
    f = WEAR_FACTOR.get(product.wear, 1.0)
    optimal = _round_price((0.7 * mid + 0.3 * high) * f, mid)
    quick = _round_price((0.6 * low + 0.4 * mid) * f, mid)
    if quick >= optimal:
        quick = _round_price(optimal * 0.92, mid)

    dispersion = (high - low) / mid if mid else 1.0
    conf = 100 * (0.5 * min(1, total / 12) + 0.3 * (1 - min(1, dispersion)) + 0.2 * min(1, len(sources) / 3))
    conf *= 0.7 + 0.3 * product.confidence / 100
    conf = min(conf, 95)
    if total < 3:
        conf = min(conf, 40)
        warnings.append("few_samples")
    conf_i = int(round(conf))
    if conf_i < 50:
        warnings.append("low_confidence")
    basis = (f"Dựa trên {total} mẫu giá từ {len(sources)} nguồn (trung vị {fmt_vnd(mid * f)} sau khi điều chỉnh theo tình trạng "
             f"{product.wear}).")
    return Pricing(quick, optimal, conf_i, basis), warnings


class PricingAgent:
    name, label, critical = "pricing", "Định giá", False

    def run(self, ctx: Context) -> None:
        assert ctx.product is not None
        pr, w = compute_pricing(ctx.research, ctx.product)
        ctx.pricing = pr
        ctx.warnings += w


# ------------------------------------------------------------------ 4. Content
class ContentOut(BaseModel):
    titles: list[str] = Field(min_length=1, max_length=5)
    descriptions: list[str] = Field(min_length=1, max_length=3)
    hashtags: list[str] = Field(default_factory=list, max_length=12)
    post_time: str = DEFAULT_POST_TIME

    @field_validator("titles")
    @classmethod
    def _t(cls, v: list[str]) -> list[str]:
        v = [t.strip()[:100] for t in v if t and t.strip()]
        if not v:
            raise ValueError("titles rỗng")
        return v

    @field_validator("descriptions")
    @classmethod
    def _d(cls, v: list[str]) -> list[str]:
        v = [d.strip()[:1500] for d in v if d and d.strip()]
        if not v:
            raise ValueError("descriptions rỗng")
        return v

    @field_validator("hashtags")
    @classmethod
    def _h(cls, v: list[str]) -> list[str]:
        out: list[str] = []
        for h in v:
            h = "#" + re.sub(r"[\s#]+", "", h.lower())
            if len(h) > 1 and h not in out:
                out.append(h)
        return out[:8]

    @field_validator("post_time")
    @classmethod
    def _p(cls, v: str) -> str:
        return v.strip()[:120] or DEFAULT_POST_TIME


CONTENT_PROMPT = """[TASK:content]
Bạn viết tin rao bán đồ cũ bằng tiếng Việt có dấu, xưng "bạn", trung thực, không phóng đại.
Chỉ dùng thông tin dưới đây; thông số nào chưa biết thì ghi "chưa rõ", TUYỆT ĐỐI không bịa. Không dùng emoji.
Tên sản phẩm: {name}
Danh mục: {category} | Thương hiệu: {brand} | Model: {model} | Tình trạng: {wear}
Giá đề xuất: {price}
Phiên bản viết: {variant} (viết khác các phiên bản trước nếu lớn hơn 1)
Trả về DUY NHẤT một JSON:
{{"titles": [2 tiêu đề, mỗi tiêu đề tối đa 70 ký tự], "descriptions": [1 mô tả 60-600 ký tự, nêu tình trạng và lưu ý khi mua],
 "hashtags": [5-8 hashtag chữ thường, không dấu cách], "post_time": "khung giờ đăng gợi ý"}}"""


class ContentAgent:
    name, label, critical = "content", "Soạn nội dung tin", True

    def __init__(self, llm: LLMProvider, retries: int = 3, backoff: float = 1.0, sleep=None):
        self.llm, self.retries, self.backoff, self.sleep = llm, retries, backoff, sleep

    def run(self, ctx: Context) -> None:
        p = ctx.product
        assert p is not None
        price = fmt_vnd(ctx.pricing.optimal) if ctx.pricing and ctx.pricing.optimal else "chưa có (người bán tự nhập)"
        kw = {"sleep": self.sleep} if self.sleep else {}
        out = generate_validated(
            self.llm,
            CONTENT_PROMPT.format(name=p.name, category=p.category, brand=p.brand or "chưa rõ", model=p.model or "chưa rõ",
                                  wear=p.wear, price=price, variant=ctx.variant),
            ContentOut, (), retries=self.retries, backoff=self.backoff, deadline=ctx.deadline, **kw,
        )
        ctx.content = Content(out.titles, out.descriptions, out.hashtags, out.post_time)
