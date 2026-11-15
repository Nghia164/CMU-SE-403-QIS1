"""Đánh giá chất lượng gợi ý giá của AI (B14): so giá AI đề xuất với giá bán thực.

Hai chế độ nạp dữ liệu:
  recorded  CSV xuất từ Backend (`GET /api/v1/admin/ai-quality?format=csv`): giá AI đã đề xuất lúc đó, giá niêm yết, giá bán thực.
  replay    CSV các ca đã biết giá bán (`category,name,brand,model,condition,actual_price`): chạy lại logic định giá hiện tại
            trên bảng giá tham khảo, dùng để so sánh các phiên bản thuật toán (không cần Gemini, không cần ảnh).

Sai số có dấu = (giá dự đoán - giá thực) / giá thực; dương nghĩa là AI đề xuất cao hơn thực tế. Cùng định nghĩa với Backend."""
from __future__ import annotations

import csv
import math
import statistics
from dataclasses import dataclass

from app.agents import CsvReferenceSource, Research, compute_pricing
from app.core import Product

# Mục tiêu đề xuất (nhóm duyệt, xem docs/AI-EVALUATION.md). Chỉ có ý nghĩa khi đủ mẫu.
TARGETS = {"coverage": 0.60, "mdape": 0.15, "within_20": 0.70}
MIN_SAMPLES = 20
BUCKETS = [("dưới 50", 0, 50), ("50 đến 69", 50, 70), ("70 trở lên", 70, 101)]


@dataclass
class Case:
    id: str
    category: str = ""
    condition: str = ""
    actual: int = 0  # giá bán thực; 0 = chưa bán hoặc chưa biết
    quick: int = 0
    optimal: int = 0  # 0 = AI không đề xuất giá
    confidence: int = 0
    listing: int = 0  # giá người bán niêm yết; 0 = không có


def _int(v) -> int:
    try:
        return int(float((v or "0").strip() or 0))
    except (ValueError, AttributeError):
        return 0


def load_recorded(path: str) -> list[Case]:
    with open(path, encoding="utf-8", newline="") as f:
        return [
            Case(id=r.get("id", ""), category=r.get("category", ""), condition=r.get("condition", ""), actual=_int(r.get("actual_price")),
                 quick=_int(r.get("ai_quick")), optimal=_int(r.get("ai_optimal")), confidence=_int(r.get("ai_confidence")), listing=_int(r.get("listing_price")))
            for r in csv.DictReader(f)
        ]


def replay(cases_path: str, reference_path: str, leave_one_out: bool = True, today=None) -> list[Case]:
    """Chạy lại PricingAgent trên bảng giá tham khảo. `leave_one_out` bỏ mẫu giống hệt giá bán của ca đang xét để không "nhìn trộm" đáp án."""
    src = CsvReferenceSource(reference_path, today=today) if today else CsvReferenceSource(reference_path)
    out: list[Case] = []
    with open(cases_path, encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            actual = _int(r.get("actual_price"))
            product = Product(name=r.get("name", ""), category=r.get("category", "khac") or "khac", brand=r.get("brand", ""),
                              model=r.get("model", ""), wear=r.get("condition", "Tốt") or "Tốt")
            samples = src.fetch(product)
            if leave_one_out:
                samples = [s for s in samples if not (s.price == actual and (s.condition or "") == (r.get("condition") or ""))]
            pricing, _ = compute_pricing(Research(samples=samples), product)
            out.append(Case(id=r.get("id", ""), category=product.category, condition=product.wear, actual=actual,
                            quick=pricing.quick, optimal=pricing.optimal, confidence=pricing.confidence, listing=_int(r.get("listing_price"))))
    return out


def summarize(signed: list[float]) -> dict:
    if not signed:
        return {"n": 0, "mape": 0.0, "mdape": 0.0, "bias": 0.0, "within_10": 0.0, "within_20": 0.0}
    a = [abs(x) for x in signed]
    n = len(a)
    return {"n": n, "mape": round(sum(a) / n, 4), "mdape": round(statistics.median(a), 4), "bias": round(sum(signed) / n, 4),
            "within_10": round(sum(x <= 0.10 for x in a) / n, 4), "within_20": round(sum(x <= 0.20 for x in a) / n, 4)}


def _err(pred: int, actual: int) -> float:
    return (pred - actual) / actual


def evaluate(cases: list[Case]) -> dict:
    priced = [c for c in cases if c.optimal > 0]
    scored = [c for c in priced if c.actual > 0]
    rep: dict = {
        "n_cases": len(cases), "n_priced": len(priced), "n_scored": len(scored),
        "coverage": round(len(priced) / len(cases), 4) if cases else 0.0,
        "accuracy": summarize([_err(c.optimal, c.actual) for c in scored]),
        "quick_accuracy": summarize([_err(c.quick, c.actual) for c in scored if c.quick > 0]),
    }
    n = len(scored)
    rep["in_range"] = round(sum(c.quick <= c.actual <= c.optimal for c in scored) / n, 4) if n else 0.0
    rep["below_quick"] = round(sum(c.actual < c.quick for c in scored) / n, 4) if n else 0.0
    rep["above_optimal"] = round(sum(c.actual > c.optimal for c in scored) / n, 4) if n else 0.0
    with_listing = [c for c in priced if c.listing > 0]
    rep["adoption"] = summarize([_err(c.listing, c.optimal) for c in with_listing])
    rep["adoption_within_5"] = round(sum(abs(_err(c.listing, c.optimal)) <= 0.05 for c in with_listing) / len(with_listing), 4) if with_listing else 0.0
    # Mốc so sánh: giá người bán tự niêm yết có sát giá bán thực hơn giá AI không?
    both = [c for c in scored if c.listing > 0]
    rep["baseline_listing"] = summarize([_err(c.listing, c.actual) for c in both])
    rep["ai_on_same_cases"] = summarize([_err(c.optimal, c.actual) for c in both])
    rep["calibration"] = [{"label": lbl, **summarize([_err(c.optimal, c.actual) for c in scored if lo <= c.confidence < hi])} for lbl, lo, hi in BUCKETS]
    cats: dict[str, list[float]] = {}
    for c in scored:
        cats.setdefault(c.category or "(không rõ)", []).append(_err(c.optimal, c.actual))
    rep["by_category"] = {k: summarize(v) for k, v in sorted(cats.items())}
    return rep


def check(rep: dict, min_samples: int = MIN_SAMPLES) -> tuple[str, list[str]]:
    """Trả ('insufficient'|'pass'|'fail', danh sách lý do thất bại). Không đủ mẫu thì không kết luận."""
    if rep["n_scored"] < min_samples:
        return "insufficient", [f"chỉ có {rep['n_scored']} ca có giá bán thực, cần ít nhất {min_samples} mới kết luận được"]
    fails = []
    if rep["coverage"] < TARGETS["coverage"]:
        fails.append(f"độ phủ {rep['coverage']:.0%} thấp hơn mục tiêu {TARGETS['coverage']:.0%}")
    if rep["accuracy"]["mdape"] > TARGETS["mdape"]:
        fails.append(f"MdAPE {rep['accuracy']['mdape']:.1%} cao hơn mục tiêu {TARGETS['mdape']:.0%}")
    if rep["accuracy"]["within_20"] < TARGETS["within_20"]:
        fails.append(f"tỉ lệ sai số trong 20% là {rep['accuracy']['within_20']:.0%}, thấp hơn mục tiêu {TARGETS['within_20']:.0%}")
    return ("fail" if fails else "pass"), fails


def _pct(x: float) -> str:
    return f"{x * 100:.1f}%"


def to_markdown(rep: dict, title: str = "Đánh giá chất lượng gợi ý giá của AI") -> str:
    a = rep["accuracy"]
    status, fails = check(rep)
    L = [f"# {title}", "",
         f"- Số ca: **{rep['n_cases']}**; AI có đề xuất giá: **{rep['n_priced']}** (độ phủ {_pct(rep['coverage'])}); có giá bán thực để so: **{rep['n_scored']}**.",
         f"- Kết luận theo mục tiêu: **{ {'pass': 'đạt', 'fail': 'chưa đạt', 'insufficient': 'chưa đủ mẫu'}[status] }**" + ("".join(f"\n  - {x}" for x in fails) if fails else ""),
         "", "## Độ chính xác của giá tối ưu so với giá bán thực", "",
         "| Chỉ số | Giá trị |", "|---|---|",
         f"| MAPE (sai số tuyệt đối trung bình) | {_pct(a['mape'])} |", f"| MdAPE (trung vị) | {_pct(a['mdape'])} |",
         f"| Thiên lệch (dương = AI cao hơn thực tế) | {a['bias'] * 100:+.1f}% |",
         f"| Trong ±10% | {_pct(a['within_10'])} |", f"| Trong ±20% | {_pct(a['within_20'])} |",
         f"| Giá bán nằm giữa giá nhanh và giá tối ưu | {_pct(rep['in_range'])} |",
         f"| Giá bán thấp hơn giá nhanh | {_pct(rep['below_quick'])} |", f"| Giá bán cao hơn giá tối ưu | {_pct(rep['above_optimal'])} |",
         "", "## Người bán có theo giá AI không", "",
         f"- Sai lệch trung vị giữa giá niêm yết và giá tối ưu AI: {_pct(rep['adoption']['mdape'])} (n={rep['adoption']['n']}); trong ±5%: {_pct(rep['adoption_within_5'])}.",
         f"- Cùng các ca có cả hai giá: MdAPE của giá AI {_pct(rep['ai_on_same_cases']['mdape'])} so với giá người bán niêm yết {_pct(rep['baseline_listing']['mdape'])} (n={rep['baseline_listing']['n']}).",
         "", "## Độ tin cậy có phản ánh đúng không", "", "| Độ tin cậy | n | MdAPE |", "|---|---|---|"]
    L += [f"| {b['label']} | {b['n']} | {_pct(b['mdape'])} |" for b in rep["calibration"]]
    L += ["", "Độ tin cậy cao mà MdAPE cũng cao nghĩa là AI tự tin sai; cần chỉnh công thức `confidence` trong `compute_pricing`.", "", "## Theo danh mục", "",
          "| Danh mục | n | MdAPE | Thiên lệch |", "|---|---|---|---|"]
    L += [f"| {k} | {v['n']} | {_pct(v['mdape'])} | {v['bias'] * 100:+.1f}% |" for k, v in rep["by_category"].items()]
    return "\n".join(L) + "\n"
