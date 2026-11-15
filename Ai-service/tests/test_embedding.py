"""B10: pipeline sinh embedding cho tin đăng."""
import math

import httpx
import pytest
from fastapi.testclient import TestClient

from app.adapters import GatewayClient, GatewayError, NullGateway
from app.core import AIError, ListingDoc, Settings
from app.embedding import EMBED_DIM, EmbeddingPipeline, FakeEmbedder, GeminiEmbedder, build_embedder, l2_normalize, listing_text
from app.main import create_app
from test_ai import H, make_orch, settings


class EmbGateway:
    enabled = True

    def __init__(self, pending=None, fail=None):
        self.stored, self.pending, self.fail = {}, pending or [], fail

    def set_embedding(self, listing_id, vector, trace_id=""):
        if self.fail:
            raise self.fail
        self.stored[listing_id] = vector

    def pending_embeddings(self, limit, trace_id=""):
        return self.pending[:limit]

    # phần còn lại để Orchestrator dùng được
    def price_stats(self, *a, **k):
        raise GatewayError("không dùng")

    def add_comparables(self, *a, **k): ...
    def add_suggestion(self, *a, **k): ...
    def health(self):
        return "ok"


def doc(**kw):
    base = dict(listing_id="l1", title="Xe đạp Asama 26 inch", description="Mới thay lốp", category="xe", condition="Tốt", hashtags=["#xedap"])
    base.update(kw)
    return ListingDoc(**base)


def cosine(a, b):
    return sum(x * y for x, y in zip(a, b))


# ------------------------------------------------------------ embedder giả
def test_fake_embedder_dim_unit_norm_deterministic():
    e = FakeEmbedder()
    v = e.embed("Xe đạp Asama")
    assert len(v) == EMBED_DIM
    assert math.isclose(math.sqrt(sum(x * x for x in v)), 1.0, rel_tol=1e-9)
    assert v == e.embed("Xe đạp Asama")


def test_fake_embedder_similar_text_is_closer():
    e = FakeEmbedder()
    a = e.embed("Xe đạp Asama 26 inch mới thay lốp")
    near = e.embed("Xe đạp Asama 26 inch đã qua sử dụng")
    far = e.embed("iPhone 12 128GB pin 86 phần trăm")
    assert cosine(a, near) > cosine(a, far) + 0.2


def test_fake_embedder_ignores_accents_and_case():
    e = FakeEmbedder()
    assert e.embed("Xe đạp Asama") == e.embed("XE DAP asama")


def test_listing_text_includes_fields_and_is_capped():
    t = listing_text(doc())
    assert "Xe đạp Asama" in t and "Danh mục: xe" in t and "Tình trạng: Tốt" in t and "#xedap" in t
    assert len(listing_text(doc(description="a" * 2000))) <= 2000


def test_l2_normalize_zero_vector_is_safe():
    assert l2_normalize([0.0, 0.0]) == [0.0, 0.0]


# ------------------------------------------------------------ Gemini
def gemini_with(handler):
    return GeminiEmbedder("key", "gemini-embedding-001", httpx.Client(transport=httpx.MockTransport(handler)))


def test_gemini_embedder_request_and_normalization():
    seen = {}

    def h(r: httpx.Request):
        import json

        seen["key"], seen["body"], seen["path"] = r.headers["x-goog-api-key"], json.loads(r.content), r.url.path
        return httpx.Response(200, json={"embedding": {"values": [3.0, 4.0] + [0.0] * (EMBED_DIM - 2)}})

    v = gemini_with(h).embed("xe đạp")
    assert seen["key"] == "key" and seen["path"].endswith("gemini-embedding-001:embedContent")
    assert seen["body"]["outputDimensionality"] == EMBED_DIM and seen["body"]["taskType"] == "RETRIEVAL_DOCUMENT"
    assert seen["body"]["content"]["parts"][0]["text"] == "xe đạp"
    assert math.isclose(v[0], 0.6) and math.isclose(v[1], 0.8)  # đã chuẩn hóa về độ dài 1


@pytest.mark.parametrize("status,retryable,code", [(429, True, "llm_rate_limited"), (503, True, "embedding_failed"), (400, False, "embedding_failed")])
def test_gemini_embedder_error_mapping(status, retryable, code):
    with pytest.raises(AIError) as ei:
        gemini_with(lambda r: httpx.Response(status)).embed("x")
    assert ei.value.retryable is retryable and ei.value.code == code


def test_gemini_embedder_bad_payload_is_retryable_error():
    with pytest.raises(AIError) as ei:
        gemini_with(lambda r: httpx.Response(200, json={"oops": 1})).embed("x")
    assert ei.value.code == "embedding_failed"


def test_build_embedder_picks_provider():
    assert build_embedder(settings()).name == "fake"
    assert build_embedder(settings(llm_provider="gemini", gemini_api_key="k")).name == "gemini"


# ------------------------------------------------------------ pipeline
def test_index_stores_vector_through_gateway():
    gw = EmbGateway()
    dim = EmbeddingPipeline(FakeEmbedder(), gw).index(doc())
    assert dim == EMBED_DIM and len(gw.stored["l1"]) == EMBED_DIM


def test_index_requires_gateway():
    with pytest.raises(AIError) as ei:
        EmbeddingPipeline(FakeEmbedder(), NullGateway()).index(doc())
    assert ei.value.status == 503


def test_index_retries_transient_embedder_errors():
    calls = []

    class Flaky:
        name = "flaky"

        def embed(self, text, *, query=False):
            calls.append(1)
            if len(calls) < 3:
                raise AIError("embedding_failed", "tạm lỗi", 502, True)
            return FakeEmbedder().embed(text)

    gw = EmbGateway()
    EmbeddingPipeline(Flaky(), gw, retries=3, backoff=0.0, sleep=lambda _: None).index(doc())
    assert len(calls) == 3 and "l1" in gw.stored


def test_index_does_not_retry_permanent_errors():
    calls = []

    class Bad:
        name = "bad"

        def embed(self, text, *, query=False):
            calls.append(1)
            raise AIError("embedding_failed", "từ chối", 502, False)

    with pytest.raises(AIError):
        EmbeddingPipeline(Bad(), EmbGateway(), retries=3, backoff=0.0, sleep=lambda _: None).index(doc())
    assert len(calls) == 1


def test_index_rejects_wrong_dimension():
    class Short:
        name = "short"

        def embed(self, text, *, query=False):
            return [0.1] * 10

    with pytest.raises(AIError) as ei:
        EmbeddingPipeline(Short(), EmbGateway()).index(doc())
    assert ei.value.code == "embedding_failed"


def test_index_maps_gateway_errors():
    with pytest.raises(AIError) as ei:
        EmbeddingPipeline(FakeEmbedder(), EmbGateway(fail=GatewayError("x", 404))).index(doc())
    assert ei.value.status == 404 and not ei.value.retryable
    with pytest.raises(AIError) as ei:
        EmbeddingPipeline(FakeEmbedder(), EmbGateway(fail=GatewayError("x", 503))).index(doc())
    assert ei.value.status == 503 and ei.value.retryable


def test_backfill_counts_successes_and_failures():
    rows = [{"id": "a", "title": "Xe đạp"}, {"id": "b", "title": "Bàn học"}, {"id": "", "title": "x"}]
    gw = EmbGateway(pending=rows)
    out = EmbeddingPipeline(FakeEmbedder(), gw).backfill(10)
    assert out["processed"] == 2 and out["failed"] == 1 and out["fetched"] == 3 and set(gw.stored) == {"a", "b"}


def test_backfill_respects_limit():
    gw = EmbGateway(pending=[{"id": str(i), "title": "t"} for i in range(10)])
    assert EmbeddingPipeline(FakeEmbedder(), gw).backfill(3)["fetched"] == 3


# ------------------------------------------------------------ Gateway client
def test_gateway_client_set_embedding_and_pending():
    seen = []

    def h(r: httpx.Request):
        import json

        seen.append((r.method, r.url.raw_path.decode().split("?")[0], dict(r.url.params), json.loads(r.content) if r.content else None, r.headers["authorization"]))
        if r.method == "PUT":
            return httpx.Response(204)
        return httpx.Response(200, json={"items": [{"id": "a", "title": "t"}]})

    gw = GatewayClient("http://gw", "tok", httpx.Client(transport=httpx.MockTransport(h)))
    gw.set_embedding("l/1", [0.1, 0.2], "tr")
    assert gw.pending_embeddings(5) == [{"id": "a", "title": "t"}]
    assert seen[0][:2] == ("PUT", "/v1/listings/l%2F1/embedding") and seen[0][3] == {"embedding": [0.1, 0.2]} and seen[0][4] == "Bearer tok"
    assert seen[1][:3] == ("GET", "/v1/listings/pending-embedding", {"limit": "5"})


def test_gateway_error_carries_status():
    gw = GatewayClient("http://gw", "tok", httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(404))))
    with pytest.raises(GatewayError) as ei:
        gw.set_embedding("x", [0.0])
    assert ei.value.status == 404


# ------------------------------------------------------------ API
@pytest.fixture
def api():
    gw = EmbGateway(pending=[{"id": "a", "title": "Xe đạp"}])
    orch, _ = make_orch(gateway=gw)
    return TestClient(create_app(settings(), orch, embedder=FakeEmbedder())), gw


def test_embed_listing_endpoint(api):
    c, gw = api
    body = {"listing_id": "l9", "title": "Xe đạp Asama", "category": "xe"}
    assert c.post("/v1/embeddings/listing", json=body).status_code == 401
    r = c.post("/v1/embeddings/listing", json=body, headers=H)
    assert r.status_code == 200 and r.json() == {"listing_id": "l9", "dim": EMBED_DIM, "model": "fake"}
    assert len(gw.stored["l9"]) == EMBED_DIM


def test_embed_listing_validation(api):
    c, _ = api
    assert c.post("/v1/embeddings/listing", json={"listing_id": "", "title": "x"}, headers=H).status_code == 400
    assert c.post("/v1/embeddings/listing", json={"listing_id": "a", "title": "x" * 300}, headers=H).status_code == 400


def test_backfill_endpoint(api):
    c, gw = api
    assert c.post("/v1/embeddings/backfill").status_code == 401
    r = c.post("/v1/embeddings/backfill?limit=10", headers=H)
    assert r.status_code == 200 and r.json()["processed"] == 1 and "a" in gw.stored
    assert c.post("/v1/embeddings/backfill?limit=0", headers=H).status_code == 400


def test_embedding_without_gateway_is_503():
    orch, _ = make_orch(gateway=NullGateway())
    c = TestClient(create_app(settings(), orch, embedder=FakeEmbedder()))
    r = c.post("/v1/embeddings/listing", json={"listing_id": "a", "title": "t"}, headers=H)
    assert r.status_code == 503 and r.json()["error"]["code"] == "not_ready" and r.json()["error"]["retryable"] is True
