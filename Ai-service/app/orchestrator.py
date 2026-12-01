"""Orchestrator: điều phối các agent theo thứ tự, ghi tiến độ, hạ cấp có kiểm soát khi một bước lỗi."""
from __future__ import annotations

import logging
import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Callable

from .adapters import Cache, GatewayError, cache_key, load_images
from .agents import (Agent, Context, ContentAgent, PriceResearchAgent, PricingAgent, VisionAgent, Content, DEFAULT_POST_TIME)
from .core import (AIError, ContentResponse, JobState, Product, RegenerateRequest, STEP_LABELS, Settings, StepState,
                   SuggestRequest, SuggestResponse)

log = logging.getLogger("ai")
OnStep = Callable[[int, str], None]  # (chỉ số bước, trạng thái)


class Orchestrator:
    def __init__(self, agents: list[Agent], *, store, gateway, cache: Cache, settings: Settings):
        self.agents: list[Agent] = list(agents)
        self.store, self.gateway, self.cache, self.s = store, gateway, cache, settings

    def register(self, agent: Agent, index: int | None = None) -> None:
        """Thêm agent mới vào pipeline mà không sửa agent cũ (QA-M3)."""
        self.agents.insert(len(self.agents) if index is None else index, agent)

    @property
    def labels(self) -> list[str]:
        return [a.label for a in self.agents]

    # ---------------------------------------------------------- gợi ý đầy đủ
    def suggest(self, req: SuggestRequest, *, trace_id: str = "", job_id: str = "", on_step: OnStep | None = None) -> SuggestResponse:
        t0 = time.monotonic()
        notify = on_step or (lambda i, s: None)
        images = load_images(self.store, req.image_keys, self.s.max_image_bytes)
        key = cache_key(images, req.hint, req.category, req.condition)
        hit = self.cache.get(key)
        if hit:
            r = SuggestResponse.model_validate_json(hit)
            for i in range(len(self.agents)):
                notify(i, "done")
            log.info("suggest trace=%s images=%d cache=hit ms=%d", trace_id, len(images), (time.monotonic() - t0) * 1000)
            return r.model_copy(update={"trace_id": trace_id, "cached": True})

        deadline = t0 + self.s.deadline_seconds
        ctx = Context(req=req, trace_id=trace_id, job_id=job_id, images=images, deadline=deadline)
        for i, agent in enumerate(self.agents):
            if time.monotonic() > deadline:
                raise AIError("timeout", "Quá thời hạn xử lý gợi ý.", 504, True)
            notify(i, "running")
            try:
                agent.run(ctx)
                notify(i, "done")
            except AIError:
                notify(i, "error")
                if agent.critical:
                    raise
                ctx.warnings.append(f"step_failed:{agent.name}")
        resp = self._assemble(ctx)
        self.cache.set(key, resp.model_dump_json(), self.s.cache_ttl)
        self._persist(ctx, resp)
        log.info("suggest trace=%s images=%d warnings=%s ms=%d", trace_id, len(images), resp.warnings, (time.monotonic() - t0) * 1000)
        return resp

    def _assemble(self, ctx: Context) -> SuggestResponse:
        assert ctx.product is not None and ctx.content is not None
        pr = ctx.pricing
        ev = ctx.research.evidence[:10] if ctx.research else []
        return SuggestResponse(
            titles=ctx.content.titles, descriptions=ctx.content.descriptions, hashtags=ctx.content.hashtags,
            price_quick=pr.quick if pr else 0, price_optimal=pr.optimal if pr else 0, confidence=pr.confidence if pr else 0,
            basis=pr.basis if pr else "Chưa đủ dữ liệu giá tương tự để đề xuất. Bạn hãy tự nhập giá.",
            sources=ev, product=ctx.product, post_time=ctx.content.post_time,
            warnings=list(dict.fromkeys(ctx.warnings)), trace_id=ctx.trace_id,
        )

    def _persist(self, ctx: Context, resp: SuggestResponse) -> None:
        """Lưu bằng chứng và lịch sử qua Gateway; best-effort, không làm hỏng kết quả."""
        if not ctx.job_id:
            return
        try:
            if ctx.research and ctx.research.samples:
                self.gateway.add_comparables(ctx.job_id, ctx.research.samples, ctx.trace_id)
            self.gateway.add_suggestion(ctx.job_id, resp.model_dump(exclude={"trace_id", "cached"}), ctx.trace_id)
        except GatewayError:
            log.warning("không lưu được lịch sử qua Gateway trace=%s", ctx.trace_id)

    # ---------------------------------------------------------- tạo lại nội dung
    def regenerate(self, req: RegenerateRequest, trace_id: str = "") -> ContentResponse:
        content_agent = next((a for a in self.agents if a.name == "content"), None)
        if content_agent is None:
            raise AIError("not_ready", "Chưa cấu hình agent nội dung.", 503)
        from .agents import Pricing

        ctx = Context(req=None, trace_id=trace_id, variant=req.variant, product=req.product,
                      pricing=Pricing(optimal=req.price_optimal))
        content_agent.run(ctx)
        c: Content = ctx.content  # type: ignore[assignment]
        return ContentResponse(titles=c.titles, descriptions=c.descriptions, hashtags=c.hashtags,
                               post_time=c.post_time or DEFAULT_POST_TIME, trace_id=trace_id)


def build_orchestrator(s: Settings, llm, store, gateway, cache) -> Orchestrator:
    from .agents import CsvReferenceSource

    sources = [CsvReferenceSource(s.price_seed_file)] if s.price_seed_file else []
    agents: list[Agent] = [
        VisionAgent(llm, s.llm_retries, s.llm_backoff),
        PriceResearchAgent(gateway, sources),
        PricingAgent(),
        ContentAgent(llm, s.llm_retries, s.llm_backoff),
    ]
    return Orchestrator(agents, store=store, gateway=gateway, cache=cache, settings=s)


# ------------------------------------------------------------------ job bất đồng bộ
class JobManager:
    """Job chạy nền kèm tiến độ từng bước. Trạng thái giữ trong bộ nhớ 1 giờ."""

    TTL = 3600

    def __init__(self, orch: Orchestrator, workers: int = 4):
        self.orch = orch
        self.pool = ThreadPoolExecutor(max_workers=workers, thread_name_prefix="job")
        self.jobs: dict[str, tuple[float, JobState]] = {}
        self.lock = threading.Lock()

    def _gc(self) -> None:
        now = time.time()
        for k in [k for k, (t, _) in self.jobs.items() if now - t > self.TTL]:
            self.jobs.pop(k, None)

    def submit(self, req: SuggestRequest, trace_id: str) -> JobState:
        jid = "aij_" + uuid.uuid4().hex[:16]
        st = JobState(id=jid, steps=[StepState(label=l) for l in self.orch.labels])
        with self.lock:
            self._gc()
            self.jobs[jid] = (time.time(), st)
        self.pool.submit(self._run, jid, req, trace_id)
        return st

    def get(self, jid: str) -> JobState | None:
        with self.lock:
            v = self.jobs.get(jid)
            return v[1].model_copy(deep=True) if v else None

    def _run(self, jid: str, req: SuggestRequest, trace_id: str) -> None:
        def upd(fn) -> None:
            with self.lock:
                fn(self.jobs[jid][1])

        def on_step(i: int, status: str) -> None:
            def f(st: JobState) -> None:
                st.status = "RUNNING"
                st.steps[i].status = status  # type: ignore[assignment]
                st.progress = int(sum(1 for s in st.steps if s.status == "done") * 100 / len(st.steps))
            upd(f)

        try:
            res = self.orch.suggest(req, trace_id=trace_id, job_id=jid, on_step=on_step)
            upd(lambda st: (setattr(st, "result", res), setattr(st, "status", "SUCCEEDED"), setattr(st, "progress", 100)))
        except AIError as e:
            err = {"code": e.code, "message": e.message, "retryable": e.retryable}
            upd(lambda st: (setattr(st, "error", err), setattr(st, "status", "FAILED")))
        except Exception:  # lỗi không lường trước: không lộ chi tiết
            log.exception("job %s lỗi", jid)
            err = {"code": "internal", "message": "Lỗi nội bộ khi tạo gợi ý.", "retryable": True}
            upd(lambda st: (setattr(st, "error", err), setattr(st, "status", "FAILED")))
