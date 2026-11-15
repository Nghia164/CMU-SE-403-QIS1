"""AI Service: API theo docs/AI-CONTRACT.md (v1). Chạy: uvicorn --factory app.main:create_app"""
from __future__ import annotations

import hmac
import logging
import threading
import time
import uuid

from fastapi import Depends, FastAPI, Header, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, PlainTextResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from .adapters import build_cache, build_gateway, build_store
from .core import AIError, ContentResponse, JobState, ListingDoc, RegenerateRequest, Settings, SuggestRequest, SuggestResponse
from .embedding import EmbeddingPipeline, build_embedder
from .llm import build_llm
from .orchestrator import JobManager, Orchestrator, build_orchestrator

VERSION = "v1"
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")


def _err(status: int, code: str, message: str, retryable: bool, rid: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message, "retryable": retryable, "request_id": rid}})


def create_app(settings: Settings | None = None, orchestrator: Orchestrator | None = None, llm=None, embedder=None) -> FastAPI:
    s = settings or Settings.from_env()
    s.validate()
    if orchestrator is None:
        llm = llm or build_llm(s.llm_provider, s.gemini_api_key, s.gemini_model)
        orchestrator = build_orchestrator(s, llm, build_store(s), build_gateway(s), build_cache(s))
    orch = orchestrator
    jobs = JobManager(orch, s.job_workers)
    embedding = EmbeddingPipeline(embedder or build_embedder(s), orch.gateway, s.llm_retries, s.llm_backoff)
    llm_name = getattr(llm, "name", s.llm_provider)

    app = FastAPI(title="MASM AI Service", version=VERSION, docs_url=None, redoc_url=None, openapi_url=None)

    # Số liệu Prometheus (G5): đếm yêu cầu và thời gian theo đường dẫn mẫu và mã trạng thái.
    stats_lock = threading.Lock()
    req_count: dict[tuple[str, int], int] = {}
    req_seconds: dict[tuple[str, int], float] = {}

    @app.middleware("http")
    async def trace(request: Request, call_next):
        request.state.trace_id = request.headers.get("x-trace-id") or uuid.uuid4().hex[:16]
        start = time.perf_counter()
        resp = await call_next(request)
        resp.headers["X-Trace-Id"] = request.state.trace_id
        route = request.scope.get("route")
        key = (getattr(route, "path", "unmatched"), resp.status_code)
        with stats_lock:
            req_count[key] = req_count.get(key, 0) + 1
            req_seconds[key] = req_seconds.get(key, 0.0) + (time.perf_counter() - start)
        return resp

    @app.get("/metrics", include_in_schema=False)
    def metrics():
        lines = ["# TYPE masm_ai_requests_total counter"]
        with stats_lock:
            for (path, status), n in sorted(req_count.items()):
                lines.append(f'masm_ai_requests_total{{path="{path}",status="{status}"}} {n}')
            lines.append("# TYPE masm_ai_request_seconds_sum counter")
            for (path, status), s in sorted(req_seconds.items()):
                lines.append(f'masm_ai_request_seconds_sum{{path="{path}",status="{status}"}} {s:.6f}')
        return PlainTextResponse(chr(10).join(lines) + chr(10), media_type="text/plain; version=0.0.4")

    def tid(request: Request) -> str:
        return request.state.trace_id

    def auth(authorization: str = Header(default="")) -> None:
        if s.allow_no_auth and not s.token:
            return
        got = authorization.removeprefix("Bearer ").strip() if authorization.startswith("Bearer ") else ""
        if not got or not hmac.compare_digest(got.encode(), s.token.encode()):
            raise AIError("unauthorized", "Thiếu hoặc sai token dịch vụ.", 401)

    @app.exception_handler(AIError)
    async def ai_error(request: Request, e: AIError):
        return _err(e.status, e.code, e.message, e.retryable, tid(request))

    @app.exception_handler(RequestValidationError)
    async def bad_request(request: Request, e: RequestValidationError):
        code = "invalid_images" if any("image_keys" in str(x.get("loc")) for x in e.errors()) else "bad_request"
        msg = "Cần từ 1 đến 5 ảnh." if code == "invalid_images" else "Dữ liệu không hợp lệ."
        return _err(422 if code == "invalid_images" else 400, code, msg, False, tid(request))

    @app.exception_handler(StarletteHTTPException)
    async def http_error(request: Request, e: StarletteHTTPException):
        return _err(e.status_code, "not_found" if e.status_code == 404 else "bad_request", "Không tìm thấy." if e.status_code == 404 else "Yêu cầu không hợp lệ.", False, tid(request))

    @app.exception_handler(Exception)
    async def unexpected(request: Request, e: Exception):
        logging.getLogger("ai").exception("lỗi không lường trước trace=%s", tid(request))
        return _err(500, "internal", "Lỗi nội bộ.", True, tid(request))

    @app.get("/healthz")
    def healthz():
        return {"status": "ok", "version": VERSION, "llm": llm_name, "gateway": orch.gateway.health()}

    @app.post("/v1/suggest", response_model=SuggestResponse, dependencies=[Depends(auth)])
    def suggest(req: SuggestRequest, request: Request, x_job_id: str = Header(default="")):
        return orch.suggest(req, trace_id=tid(request), job_id=x_job_id)

    @app.post("/v1/jobs", status_code=202, dependencies=[Depends(auth)])
    def create_job(req: SuggestRequest, request: Request):
        st = jobs.submit(req, tid(request))
        return {"id": st.id, "status": st.status}

    @app.get("/v1/jobs/{job_id}", response_model=JobState, dependencies=[Depends(auth)])
    def get_job(job_id: str):
        st = jobs.get(job_id)
        if st is None:
            raise AIError("not_found", "Không tìm thấy job.", 404)
        return st

    @app.post("/v1/content/regenerate", response_model=ContentResponse, dependencies=[Depends(auth)])
    def regenerate(req: RegenerateRequest, request: Request):
        return orch.regenerate(req, tid(request))

    @app.post("/v1/embeddings/listing", dependencies=[Depends(auth)])
    def embed_listing(doc: ListingDoc, request: Request):
        """Sinh embedding cho một tin và lưu qua Gateway (Backend gọi sau khi đăng hoặc sửa tin)."""
        dim = embedding.index(doc, tid(request))
        return {"listing_id": doc.listing_id, "dim": dim, "model": embedding.embedder.name}

    @app.post("/v1/embeddings/backfill", dependencies=[Depends(auth)])
    def embed_backfill(request: Request, limit: int = Query(default=50, ge=1, le=100)):
        """Sinh embedding cho các tin còn thiếu. Vận hành chạy tay sau khi bật Gateway (docs/DEPLOYMENT.md)."""
        return embedding.backfill(limit, tid(request))

    return app
