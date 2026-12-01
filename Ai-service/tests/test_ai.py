import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.adapters import (FakeStore, GatewayClient, GatewayError, MemoryCache, NullGateway, load_images, sniff_mime)
from app.agents import (ContentAgent, Context, CsvReferenceSource, PriceResearchAgent, PricingAgent, Research, VisionAgent,
                        compute_pricing, remove_outliers)
from app.core import AIError, PriceSample, PriceStats, Product, Settings, SuggestRequest
from app.llm import FakeLLM, GeminiProvider, extract_json, generate_validated
from app.main import create_app
from app.orchestrator import Orchestrator, build_orchestrator

JPEG = b"\xff\xd8\xff\xe0" + b"0" * 64
TOKEN = "t" * 40


def settings(**kw):
    base = dict(token=TOKEN, llm_backoff=0.0, deadline_seconds=30.0)
    base.update(kw)
    return Settings(**base)


def no_sleep(_):
    return None


class StubGateway:
    enabled = True

    def __init__(self, stats=None, fail=False):
        self.stats, self.fail, self.saved = stats, fail, []

    def price_stats(self, category, q, trace_id=""):
        if self.fail:
            raise GatewayError("down")
        return self.stats or PriceStats()

    def add_comparables(self, job_id, items, trace_id=""):
        self.saved.append(("cmp", job_id, len(items)))

    def add_suggestion(self, job_id, suggested, trace_id=""):
        self.saved.append(("sug", job_id))

    def health(self):
        return "ok"


def stats(n=14, p25=9_000_000, med=10_500_000, p75=11_500_000):
    return PriceStats(count=n, min=p25 - 1, p25=p25, median=med, p75=p75, max=p75 + 1)


def make_orch(llm=None, gateway=None, files=None, **skw):
    s = settings(**skw)
    llm = llm or FakeLLM()
    store = FakeStore(files if files is not None else {"uploads/u/a.jpg": JPEG})
    orch = build_orchestrator(s, llm, store, gateway or StubGateway(stats()), MemoryCache())
    return orch, llm


def req(**kw):
    return SuggestRequest(image_keys=["uploads/u/a.jpg"], **kw)


# ------------------------------------------------------------ LLM và schema
def test_extract_json_fence():
    assert extract_json('```json\n{"a": 1}\n```') == {"a": 1}


def test_generate_validated_retries_bad_output():
    llm = FakeLLM(["không phải json", {"name": "Xe", "category": "xe", "wear": "Tốt", "confidence": 70}])
    from app.agents import VisionOut

    out = generate_validated(llm, "[TASK:vision]", VisionOut, retries=3, sleep=no_sleep)
    assert out.name == "Xe" and len(llm.calls) == 2
    assert "không hợp lệ" in llm.calls[1]  # có phản hồi lỗi cho lần thử sau


def test_generate_validated_gives_up_after_retries():
    from app.agents import VisionOut

    llm = FakeLLM(["x", "y", "z"])
    with pytest.raises(AIError) as e:
        generate_validated(llm, "p", VisionOut, retries=3, sleep=no_sleep)
    assert e.value.code == "llm_failed" and e.value.status == 502


def test_non_retryable_error_not_retried():
    from app.agents import VisionOut

    llm = FakeLLM([AIError("llm_failed", "x", 502, False)])
    with pytest.raises(AIError):
        generate_validated(llm, "p", VisionOut, retries=3, sleep=no_sleep)
    assert len(llm.calls) == 1


def test_gemini_maps_status_codes():
    def handler(status):
        return httpx.MockTransport(lambda r: httpx.Response(status, json={}))

    for status, code, retry in [(429, "llm_rate_limited", True), (503, "llm_failed", True), (400, "llm_failed", False)]:
        g = GeminiProvider("k", "m", httpx.Client(transport=handler(status)))
        with pytest.raises(AIError) as e:
            g.generate("hi")
        assert e.value.code == code and e.value.retryable is retry


def test_gemini_parses_text_and_sends_key_header():
    seen = {}

    def h(r: httpx.Request):
        seen["key"] = r.headers.get("x-goog-api-key")
        seen["body"] = json.loads(r.content)
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": '{"ok": true}'}]}}]})

    g = GeminiProvider("secret", "m", httpx.Client(transport=httpx.MockTransport(h)))
    from app.llm import ImagePart

    assert g.generate("hi", [ImagePart(b"abc", "image/png")]) == '{"ok": true}'
    assert seen["key"] == "secret"
    assert seen["body"]["contents"][0]["parts"][1]["inline_data"]["mime_type"] == "image/png"


# ------------------------------------------------------------ ảnh
def test_sniff_mime():
    assert sniff_mime(JPEG) == "image/jpeg"
    assert sniff_mime(b"\x89PNG\r\n\x1a\n" + b"0" * 8) == "image/png"
    assert sniff_mime(b"RIFF1234WEBPxxxx") == "image/webp"
    assert sniff_mime(b"GIF89a") is None


def test_load_images_rejects_bad_files():
    store = FakeStore({"a.jpg": JPEG, "b.exe": b"MZ" + b"0" * 10, "big.jpg": JPEG + b"0" * 2000})
    assert load_images(store, ["a.jpg"], 1000)[0].mime == "image/jpeg"
    for keys in (["b.exe"], ["big.jpg"], ["../x"], ["/abs"], ["missing.jpg"]):
        with pytest.raises(AIError) as e:
            load_images(store, keys, 1000)
        assert e.value.code == "invalid_images" and e.value.status == 422


# ------------------------------------------------------------ định giá
def test_remove_outliers_iqr():
    assert 100_000_000 not in remove_outliers([9, 10, 10, 11, 10, 12, 100_000_000])
    assert remove_outliers([1, 2, 3]) == [1, 2, 3]


def test_pricing_ranges_and_confidence():
    p = Product(name="iPhone", category="dien-tu", wear="Tốt", confidence=90)
    pr, w = compute_pricing(Research(stats=stats()), p)
    assert 0 < pr.quick < pr.optimal
    assert pr.optimal % 10_000 == 0
    assert pr.confidence >= 50 and "low_confidence" not in w
    assert "MASM" not in pr.basis and "14 mẫu" in pr.basis


def test_pricing_wear_adjusts():
    mk = lambda wear: compute_pricing(Research(stats=stats()), Product(name="x", wear=wear))[0].optimal
    assert mk("Mới") > mk("Tốt") > mk("Cũ")


def test_pricing_insufficient_never_invents():
    pr, w = compute_pricing(Research(), Product(name="x"))
    assert (pr.quick, pr.optimal, pr.confidence) == (0, 0, 0)
    assert "insufficient_data" in w
    pr2, _ = compute_pricing(None, Product(name="x"))
    assert pr2.optimal == 0


def test_pricing_few_samples_low_confidence():
    r = Research(samples=[PriceSample(source="A", title="t", price=5_000_000, condition="Tốt")])
    pr, w = compute_pricing(r, Product(name="x", confidence=100))
    assert pr.optimal > 0 and pr.confidence <= 40
    assert "few_samples" in w and "low_confidence" in w


def test_pricing_discards_outlier_samples():
    samples = [PriceSample(source="A", title="t", price=p) for p in (5_000_000, 5_100_000, 4_900_000, 5_050_000, 90_000_000)]
    pr, _ = compute_pricing(Research(samples=samples), Product(name="x"))
    assert pr.optimal < 7_000_000


# ------------------------------------------------------------ agent
def test_vision_seller_override_and_low_confidence():
    llm = FakeLLM([{"name": "Gì đó", "category": "xe", "wear": "Khá", "confidence": 30}])
    ctx = Context(req=req(hint="Xe Wave", category="xe", condition="Cũ"), images=[])
    VisionAgent(llm, sleep=no_sleep).run(ctx)
    assert (ctx.product.name, ctx.product.wear, ctx.product.confidence) == ("Xe Wave", "Cũ", 100)
    llm = FakeLLM([{"name": "Gì đó", "confidence": 30}])
    ctx = Context(req=req(), images=[])
    VisionAgent(llm, sleep=no_sleep).run(ctx)
    assert "vision_low_confidence" in ctx.warnings and ctx.product.category == "khac"


def test_research_gateway_down_is_warning_not_error():
    ctx = Context(req=req(), product=Product(name="x", category="xe"))
    PriceResearchAgent(StubGateway(fail=True)).run(ctx)
    assert ctx.warnings == ["source_unavailable:gateway"] and ctx.research.stats is None


def test_research_null_gateway():
    ctx = Context(req=req(), product=Product(name="x", category="xe"))
    PriceResearchAgent(NullGateway()).run(ctx)
    assert "source_unavailable:gateway" in ctx.warnings


def test_csv_reference_source(tmp_path):
    f = tmp_path / "p.csv"
    f.write_text("category,keywords,condition,price\ndien-tu,iphone 12,Tốt,10000000\nxe,wave,Tốt,9000000\n", encoding="utf-8")
    got = CsvReferenceSource(str(f)).fetch(Product(name="iPhone 12 64GB", category="dien-tu"))
    assert [g.price for g in got] == [10_000_000]
    assert CsvReferenceSource(str(f)).fetch(Product(name="iPhone 12", category="xe")) == []


def test_research_dedupes_samples(tmp_path):
    class Dup:
        name = "dup"
        access, terms_ref, min_interval = "own_data", "docs/PRICE-SOURCES.md", 0.0  # nguồn phải khai báo (BC-7)

        def fetch(self, p):
            return [PriceSample(source="d", title="t", price=1)] * 3

    ctx = Context(req=req(), product=Product(name="x"))
    PriceResearchAgent(NullGateway(), [Dup()]).run(ctx)
    assert len(ctx.research.samples) == 1


def test_content_normalizes_output():
    llm = FakeLLM([{"titles": ["  A  ", ""], "descriptions": ["mô tả"], "hashtags": ["Thanh Ly", "#thanhly", "ĐT"], "post_time": ""}])
    ctx = Context(req=req(), product=Product(name="x"))
    ContentAgent(llm, sleep=no_sleep).run(ctx)
    assert ctx.content.titles == ["A"] and ctx.content.hashtags == ["#thanhly", "#đt"]
    assert ctx.content.post_time


# ------------------------------------------------------------ orchestrator
def test_pipeline_happy_path_and_persist():
    gw = StubGateway(stats())
    orch, llm = make_orch(gateway=gw)
    steps = []
    r = orch.suggest(req(), trace_id="tr1", job_id="job1", on_step=lambda i, s: steps.append((i, s)))
    assert r.price_optimal > 0 and r.titles and r.sources and r.trace_id == "tr1"
    assert steps[0] == (0, "running") and steps[-1] == (3, "done")
    assert ("sug", "job1") in gw.saved


def test_cache_hit_skips_llm():
    orch, llm = make_orch()
    orch.suggest(req(hint="Xe"))
    n = len(llm.calls)
    r = orch.suggest(req(hint="Xe"))
    assert r.cached and len(llm.calls) == n
    orch.suggest(req(hint="Khác"))
    assert len(llm.calls) > n


def test_gateway_down_degrades_with_warning():
    orch, _ = make_orch(gateway=StubGateway(fail=True))
    r = orch.suggest(req())
    assert r.price_optimal == 0 and r.confidence == 0
    assert {"source_unavailable:gateway", "insufficient_data"} <= set(r.warnings)
    assert r.titles  # nội dung vẫn có để người bán sửa


def test_critical_failure_raises_and_marks_error():
    llm = FakeLLM([AIError("llm_failed", "x", 502, False)])
    orch, _ = make_orch(llm=llm)
    steps = []
    with pytest.raises(AIError) as e:
        orch.suggest(req(), on_step=lambda i, s: steps.append((i, s)))
    assert e.value.status == 502 and (0, "error") in steps


def test_deadline_exceeded():
    orch, _ = make_orch(deadline_seconds=-1)
    with pytest.raises(AIError) as e:
        orch.suggest(req())
    assert e.value.code == "timeout" and e.value.status == 504


def test_register_new_agent_without_touching_others():
    class Fake:
        name, label, critical = "authenticity", "Kiểm tra hàng giả", False

        def run(self, ctx):
            ctx.warnings.append("authenticity_checked")

    orch, _ = make_orch()
    orch.register(Fake(), index=2)
    r = orch.suggest(req())
    assert "authenticity_checked" in r.warnings and len(orch.labels) == 5


def test_regenerate_content_only():
    orch, llm = make_orch()
    from app.core import RegenerateRequest

    out = orch.regenerate(RegenerateRequest(product=Product(name="Xe Wave"), price_optimal=9_000_000, variant=2))
    assert out.titles and "Phiên bản viết: 2" in llm.calls[-1] and "9.000.000 ₫" in llm.calls[-1]


# ------------------------------------------------------------ Gateway client
def test_gateway_client_stats_and_auth_header():
    seen = {}

    def h(r: httpx.Request):
        seen["auth"], seen["trace"], seen["q"] = r.headers["authorization"], r.headers.get("x-trace-id"), dict(r.url.params)
        return httpx.Response(200, json={"category": "xe", "count": 5, "min": 1, "p25": 2, "median": 3, "p75": 4, "max": 5, "avg": 3})

    gw = GatewayClient("http://gw", "tok", httpx.Client(transport=httpx.MockTransport(h)))
    st = gw.price_stats("xe", "wave", "trace9")
    assert st.count == 5 and st.median == 3
    assert seen == {"auth": "Bearer tok", "trace": "trace9", "q": {"category": "xe", "q": "wave"}}


def test_gateway_client_errors_are_gatewayerror():
    gw = GatewayClient("http://gw", "tok", httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(503))))
    with pytest.raises(GatewayError):
        gw.price_stats("xe", "x")

    def boom(r):
        raise httpx.ConnectError("x")

    gw = GatewayClient("http://gw", "tok", httpx.Client(transport=httpx.MockTransport(boom)))
    with pytest.raises(GatewayError):
        gw.price_stats("xe", "x")
    assert gw.health() == "down"


# ------------------------------------------------------------ API
@pytest.fixture
def client():
    orch, _ = make_orch()
    return TestClient(create_app(settings(), orch))


H = {"Authorization": "Bearer " + TOKEN}
BODY = {"image_keys": ["uploads/u/a.jpg"], "hint": "iPhone 12", "category": "dien-tu", "condition": "Tốt"}


def test_healthz_open(client):
    r = client.get("/healthz")
    assert r.status_code == 200 and r.json()["version"] == "v1"


def test_auth_required(client):
    for h in ({}, {"Authorization": "Bearer sai"}, {"Authorization": TOKEN}):
        r = client.post("/v1/suggest", json=BODY, headers=h)
        assert r.status_code == 401 and r.json()["error"]["code"] == "unauthorized"


def test_suggest_ok_contract_fields(client):
    r = client.post("/v1/suggest", json=BODY, headers={**H, "X-Trace-Id": "abc", "X-Job-Id": "j1"})
    assert r.status_code == 200
    d = r.json()
    for k in ("titles", "descriptions", "hashtags", "price_quick", "price_optimal", "confidence", "basis", "sources", "product", "post_time", "warnings"):
        assert k in d
    assert d["trace_id"] == "abc" and r.headers["x-trace-id"] == "abc"
    assert d["price_quick"] < d["price_optimal"]


def test_validation_errors_use_standard_format(client):
    r = client.post("/v1/suggest", json={"image_keys": []}, headers=H)
    e = r.json()["error"]
    assert r.status_code == 422 and e["code"] == "invalid_images" and e["request_id"] and e["retryable"] is False
    r = client.post("/v1/suggest", json={**BODY, "category": "bậy"}, headers=H)
    assert r.status_code == 400 and r.json()["error"]["code"] == "bad_request"
    r = client.post("/v1/suggest", json={"image_keys": ["a"] * 6}, headers=H)
    assert r.status_code == 422


def test_bad_image_content_is_422(client):
    orch, _ = make_orch(files={"uploads/u/a.jpg": b"MZ not an image"})
    c = TestClient(create_app(settings(), orch))
    r = c.post("/v1/suggest", json=BODY, headers=H)
    assert r.status_code == 422 and r.json()["error"]["code"] == "invalid_images"


def test_llm_failure_is_502_retryable():
    orch, _ = make_orch(llm=FakeLLM(["x", "y", "z"]))
    c = TestClient(create_app(settings(), orch))
    r = c.post("/v1/suggest", json=BODY, headers=H)
    assert r.status_code == 502 and r.json()["error"]["retryable"] is True


def test_job_progress_and_result(client):
    r = client.post("/v1/jobs", json=BODY, headers=H)
    assert r.status_code == 202
    jid = r.json()["id"]
    import time

    for _ in range(100):
        j = client.get(f"/v1/jobs/{jid}", headers=H).json()
        if j["status"] in ("SUCCEEDED", "FAILED"):
            break
        time.sleep(0.05)
    assert j["status"] == "SUCCEEDED" and j["progress"] == 100
    assert [s["status"] for s in j["steps"]] == ["done"] * 4
    assert j["result"]["price_optimal"] > 0
    assert client.get("/v1/jobs/none", headers=H).status_code == 404


def test_regenerate_endpoint(client):
    r = client.post("/v1/content/regenerate", json={"product": {"name": "Xe Wave"}, "price_optimal": 9000000, "variant": 2}, headers=H)
    assert r.status_code == 200 and r.json()["titles"]


def test_settings_validation():
    with pytest.raises(ValueError):
        Settings(token="").validate()
    with pytest.raises(ValueError):
        Settings(token="short").validate()
    with pytest.raises(ValueError):
        Settings(token=TOKEN, llm_provider="gemini").validate()
    Settings(token="", allow_no_auth=True).validate()


def test_metrics_counts_requests_by_route_and_status(client):
    c = client
    c.get("/healthz")
    c.post("/v1/suggest", json={})  # thiếu token: 401
    body = c.get("/metrics").text
    assert 'masm_ai_requests_total{path="/healthz",status="200"} 1' in body
    assert 'masm_ai_requests_total{path="/v1/suggest",status="401"}' in body
    assert "masm_ai_request_seconds_sum" in body


def test_empty_llm_provider_env_falls_back_to_default(monkeypatch):
    # docker-compose truyền LLM_PROVIDER="" khi .env không đặt: phải coi như chưa đặt, không được dừng service.
    from app.core import Settings

    monkeypatch.setenv("LLM_PROVIDER", "")
    monkeypatch.setenv("AI_SERVICE_TOKEN", "x" * 32)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    s = Settings.from_env()
    s.validate()
    assert s.llm_provider == "fake"
    monkeypatch.setenv("GEMINI_API_KEY", "k")
    assert Settings.from_env().llm_provider == "gemini"


def test_llm_provider_is_swappable_without_touching_agents():
    """QA-M1 (H7): một LLMProvider mới chỉ cần có `name` và `generate`; agent và orchestrator không đổi."""
    from app.llm import FakeLLM

    calls = []

    class OtherModel:
        name = "other-model"

        def __init__(self):
            self.inner = FakeLLM()

        def generate(self, prompt, images=()):
            calls.append(self.name)
            return self.inner.generate(prompt, images)

    s = Settings(token="x" * 32, llm_provider="fake", llm_backoff=0)
    from app.adapters import FakeStore, NullGateway, MemoryCache
    from app.orchestrator import build_orchestrator

    orch = build_orchestrator(s, OtherModel(), FakeStore(), NullGateway(), MemoryCache())
    assert [type(a).__name__ for a in orch.agents][:1] == ["VisionAgent"]
    assert any(getattr(a, "llm", None).__class__.__name__ == "OtherModel" for a in orch.agents)


def test_generate_validated_respects_deadline():
    """Hạn chót có hiệu lực bên trong một agent: hết giờ thì không thử lại nữa (R12)."""
    import time as _t
    from app.agents import VisionOut
    calls = []

    class Slow:
        name = "slow"

        def generate(self, prompt, images=()):
            calls.append(1)
            raise AIError("llm_failed", "chậm", 502, True)

    sleeps = []
    # còn 100 giây: thử đủ 3 lần
    with pytest.raises(AIError):
        generate_validated(Slow(), "p", VisionOut, retries=3, sleep=sleeps.append, deadline=_t.monotonic() + 100)
    assert len(calls) == 3
    # chỉ còn 2 giây (< min_remaining 5): chỉ thử một lần rồi báo timeout, không chờ giãn cách
    calls.clear(); sleeps.clear()
    with pytest.raises(AIError) as ei:
        generate_validated(Slow(), "p", VisionOut, retries=3, sleep=sleeps.append, deadline=_t.monotonic() + 2)
    assert ei.value.code == "timeout" and ei.value.status == 504 and not ei.value.retryable
    assert len(calls) == 1 and sleeps == []
