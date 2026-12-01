"""LLMProvider: ranh giới duy nhất với mô hình AI (QA-M1). Đổi model chỉ sửa adapter ở đây."""
from __future__ import annotations

import base64
import json
import re
import time
from dataclasses import dataclass
from typing import Any, Callable, Protocol, Sequence, TypeVar

import httpx
from pydantic import BaseModel

from .core import AIError

T = TypeVar("T", bound=BaseModel)


@dataclass
class ImagePart:
    data: bytes
    mime: str


class LLMProvider(Protocol):
    name: str

    def generate(self, prompt: str, images: Sequence[ImagePart] = ()) -> str:
        """Trả về văn bản JSON thô. Lỗi dịch vụ ném AIError (có retryable)."""


def extract_json(text: str) -> Any:
    """Lấy JSON từ đầu ra của mô hình, chấp nhận rào ```json."""
    t = text.strip()
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", t, flags=re.I)
    try:
        return json.loads(t)
    except json.JSONDecodeError:
        a, b = t.find("{"), t.rfind("}")
        if a >= 0 and b > a:
            return json.loads(t[a : b + 1])
        raise


def _out_of_time(deadline: float | None, need: float) -> bool:
    """True nếu có hạn chót và thời gian còn lại ít hơn `need` giây."""
    return deadline is not None and deadline - time.monotonic() < need


def generate_validated(
    llm: LLMProvider,
    prompt: str,
    model: type[T],
    images: Sequence[ImagePart] = (),
    *,
    retries: int = 3,
    backoff: float = 1.0,
    sleep: Callable[[float], None] = time.sleep,
    deadline: float | None = None,
    min_remaining: float = 5.0,
) -> T:
    """Gọi mô hình và kiểm tra schema. Sai định dạng hoặc lỗi tạm thì thử lại (giãn cách tăng dần).

    `deadline` (time.monotonic) là hạn chót của cả pipeline: không bắt đầu lần thử lại, và không chờ giãn cách,
    nếu thời gian còn lại ít hơn `min_remaining`. Nhờ vậy hạn chót có hiệu lực cả bên trong một agent (trước đây
    chỉ kiểm tra giữa các agent, nên 3 lần thử x timeout 40 giây có thể vượt xa hạn chót và giữ worker hàng phút).
    """
    feedback = ""
    for attempt in range(retries):
        if attempt > 0 and _out_of_time(deadline, min_remaining):
            raise AIError("timeout", "Quá thời hạn xử lý gợi ý.", 504, False)
        try:
            raw = llm.generate(prompt + feedback, images)
            return model.model_validate(extract_json(raw))
        except AIError as e:
            if not e.retryable or attempt == retries - 1:
                raise
        except ValueError as e:  # gồm JSONDecodeError và pydantic.ValidationError
            feedback = f"\n\nLần trước đầu ra không hợp lệ ({str(e)[:200]}). Chỉ trả về JSON đúng định dạng yêu cầu."
        if attempt < retries - 1:
            wait = backoff * (2**attempt)
            if _out_of_time(deadline, wait + min_remaining):
                raise AIError("timeout", "Quá thời hạn xử lý gợi ý.", 504, False)
            sleep(wait)
    raise AIError("llm_failed", "Mô hình không trả về kết quả hợp lệ.", 502, True)


class GeminiProvider:
    name = "gemini"
    URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    def __init__(self, api_key: str, model: str, http: httpx.Client | None = None, timeout: float = 40.0):
        self.key, self.model = api_key, model
        self.http = http or httpx.Client(timeout=timeout)

    def generate(self, prompt: str, images: Sequence[ImagePart] = ()) -> str:
        parts: list[dict] = [{"text": prompt}]
        parts += [{"inline_data": {"mime_type": i.mime, "data": base64.b64encode(i.data).decode()}} for i in images]
        body = {
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": {"temperature": 0.4, "responseMimeType": "application/json"},
        }
        try:
            r = self.http.post(self.URL.format(model=self.model), headers={"x-goog-api-key": self.key}, json=body)
        except httpx.TimeoutException:
            raise AIError("llm_failed", "Mô hình phản hồi quá chậm.", 502, True)
        except httpx.HTTPError:
            raise AIError("llm_failed", "Không kết nối được tới mô hình.", 502, True)
        if r.status_code == 429:
            raise AIError("llm_rate_limited", "Đã hết hạn mức gọi mô hình.", 429, True)
        if r.status_code >= 500:
            raise AIError("llm_failed", "Dịch vụ mô hình đang lỗi.", 502, True)
        if r.status_code != 200:
            raise AIError("llm_failed", f"Mô hình từ chối yêu cầu ({r.status_code}).", 502, False)
        try:
            return r.json()["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError, ValueError):
            raise AIError("llm_failed", "Mô hình không trả nội dung (có thể bị chặn).", 502, True)


class FakeLLM:
    """Dùng cho dev và test. `responses` là hàng đợi đầu ra (chuỗi, dict hoặc Exception)."""

    name = "fake"

    def __init__(self, responses: list | None = None):
        self.responses = list(responses or [])
        self.calls: list[str] = []

    def generate(self, prompt: str, images: Sequence[ImagePart] = ()) -> str:
        self.calls.append(prompt)
        if self.responses:
            r = self.responses.pop(0)
            if isinstance(r, Exception):
                raise r
            return r if isinstance(r, str) else json.dumps(r, ensure_ascii=False)
        return json.dumps(self._default(prompt), ensure_ascii=False)

    @staticmethod
    def _default(prompt: str) -> dict:
        if "[TASK:vision]" in prompt:
            return {"name": "Sản phẩm đã qua sử dụng", "category": "khac", "brand": "", "model": "", "wear": "Tốt", "confidence": 60}
        m = re.search(r"Tên sản phẩm: (.+)", prompt)
        name = m.group(1).strip() if m else "Sản phẩm đã qua sử dụng"
        return {
            "titles": [f"{name}, tình trạng tốt", f"{name} giá tốt, bán nhanh"],
            "descriptions": [f"{name} đã qua sử dụng, hoạt động bình thường. Vui lòng xem kỹ ảnh và hỏi thêm trước khi mua."],
            "hashtags": ["#thanhly", "#dođu"],
            "post_time": "Tối 19:00 đến 21:30, thứ Sáu hoặc cuối tuần",
        }


def build_llm(provider: str, api_key: str, model: str) -> LLMProvider:
    if provider == "gemini":
        return GeminiProvider(api_key, model)
    return FakeLLM()
