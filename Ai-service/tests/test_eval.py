"""B14: bộ công cụ đánh giá chất lượng gợi ý giá."""
import csv
import json

import pytest

from evaluation import make_cases, run
from evaluation.metrics import Case, check, evaluate, load_recorded, replay, summarize, to_markdown


def case(i, actual, optimal, quick=0, conf=60, listing=0, cat="xe"):
    return Case(id=str(i), category=cat, condition="Tốt", actual=actual, quick=quick or int(optimal * 0.9), optimal=optimal, confidence=conf, listing=listing)


# ------------------------------------------------------------ toán học
def test_summarize_known_values():
    s = summarize([0.1, -0.2, 0.3])
    assert s["n"] == 3 and s["mape"] == 0.2 and s["mdape"] == 0.2
    assert s["bias"] == pytest.approx(0.0667, abs=1e-4)
    assert s["within_10"] == pytest.approx(0.3333, abs=1e-4) and s["within_20"] == pytest.approx(0.6667, abs=1e-4)


def test_summarize_empty_is_zeros():
    assert summarize([]) == {"n": 0, "mape": 0.0, "mdape": 0.0, "bias": 0.0, "within_10": 0.0, "within_20": 0.0}


def test_sign_convention_positive_means_ai_too_high():
    rep = evaluate([case(1, actual=1_000_000, optimal=1_200_000)])
    assert rep["accuracy"]["bias"] == pytest.approx(0.2) and rep["accuracy"]["mape"] == pytest.approx(0.2)


# ------------------------------------------------------------ evaluate
def test_coverage_counts_only_cases_where_ai_proposed_a_price():
    cases = [case(1, 1_000_000, 1_000_000), Case(id="2", actual=500_000, optimal=0), Case(id="3", actual=700_000, optimal=0)]
    rep = evaluate(cases)
    assert rep["n_cases"] == 3 and rep["n_priced"] == 1 and rep["coverage"] == pytest.approx(0.3333, abs=1e-4)


def test_unsold_cases_are_not_scored():
    rep = evaluate([case(1, actual=0, optimal=1_000_000), case(2, actual=900_000, optimal=1_000_000)])
    assert rep["n_priced"] == 2 and rep["n_scored"] == 1


def test_range_shares():
    cases = [
        case(1, actual=950_000, optimal=1_000_000, quick=900_000),   # trong khoảng
        case(2, actual=800_000, optimal=1_000_000, quick=900_000),   # thấp hơn giá nhanh
        case(3, actual=1_100_000, optimal=1_000_000, quick=900_000), # cao hơn giá tối ưu
        case(4, actual=1_000_000, optimal=1_000_000, quick=900_000), # đúng giá tối ưu vẫn tính là trong khoảng
    ]
    rep = evaluate(cases)
    assert (rep["in_range"], rep["below_quick"], rep["above_optimal"]) == (0.5, 0.25, 0.25)


def test_adoption_and_baseline_against_listing_price():
    cases = [case(1, actual=1_400_000, optimal=1_450_000, listing=1_400_000), case(2, actual=2_000_000, optimal=2_400_000, listing=2_100_000)]
    rep = evaluate(cases)
    assert rep["adoption"]["n"] == 2 and rep["adoption_within_5"] == 0.5  # ca 1: -3,4%; ca 2: -12,5%
    assert rep["baseline_listing"]["n"] == 2 and rep["baseline_listing"]["mape"] == pytest.approx(0.025)  # (0 + 5%) / 2
    assert rep["ai_on_same_cases"]["mape"] > rep["baseline_listing"]["mape"]  # ở đây người bán đúng hơn AI


def test_calibration_buckets_and_categories():
    cases = [case(1, 1_000_000, 1_000_000, conf=30), case(2, 1_000_000, 1_500_000, conf=60), case(3, 1_000_000, 1_100_000, conf=90, cat="dien-tu")]
    rep = evaluate(cases)
    got = {b["label"]: b["n"] for b in rep["calibration"]}
    assert got == {"dưới 50": 1, "50 đến 69": 1, "70 trở lên": 1}
    assert rep["by_category"]["dien-tu"]["n"] == 1 and rep["by_category"]["xe"]["n"] == 2


# ------------------------------------------------------------ kiểm tra mục tiêu
def test_check_insufficient_pass_fail():
    few = evaluate([case(i, 1_000_000, 1_000_000) for i in range(5)])
    assert check(few)[0] == "insufficient"
    good = evaluate([case(i, 1_000_000, 1_050_000) for i in range(25)])
    assert check(good) == ("pass", [])
    bad = evaluate([case(i, 1_000_000, 1_600_000) for i in range(25)])
    status, why = check(bad)
    assert status == "fail" and any("MdAPE" in w for w in why) and any("20%" in w for w in why)


def test_check_flags_low_coverage():
    cases = [case(i, 1_000_000, 1_000_000) for i in range(21)] + [Case(id=f"n{i}", actual=1, optimal=0) for i in range(30)]
    status, why = check(evaluate(cases))
    assert status == "fail" and any("độ phủ" in w for w in why)


def test_markdown_mentions_key_sections():
    md = to_markdown(evaluate([case(1, 1_000_000, 1_100_000, listing=1_050_000)]))
    for s in ("MAPE", "MdAPE", "Thiên lệch", "Độ tin cậy", "Theo danh mục", "chưa đủ mẫu"):
        assert s in md


# ------------------------------------------------------------ nạp dữ liệu
def write(path, header, rows):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)


def test_load_recorded_matches_backend_export(tmp_path):
    p = tmp_path / "q.csv"
    # đúng tiêu đề mà GET /admin/ai-quality?format=csv của Backend ghi
    write(p, ["id", "category", "condition", "ai_quick", "ai_optimal", "ai_confidence", "listing_price", "actual_price"],
          [["l1", "xe", "Tốt", "1300000", "1450000", "82", "1400000", "1400000"], ["l2", "xe", "Khá", "0", "0", "0", "900000", "0"]])
    cs = load_recorded(str(p))
    assert cs[0] == Case(id="l1", category="xe", condition="Tốt", actual=1_400_000, quick=1_300_000, optimal=1_450_000, confidence=82, listing=1_400_000)
    assert cs[1].optimal == 0 and cs[1].actual == 0


def ref_file(tmp_path, rows):
    p = tmp_path / "ref.csv"
    write(p, ["category", "keywords", "condition", "price"], rows)
    return str(p)


def test_replay_leave_one_out_does_not_peek_at_the_answer(tmp_path):
    ref = ref_file(tmp_path, [["dien-tu", "iphone 12", "Tốt", "9000000"], ["dien-tu", "iphone 12", "Tốt", "9500000"], ["dien-tu", "iphone 12", "Tốt", "10000000"],
                              ["dien-tu", "iphone 12", "Tốt", "10500000"]])
    cases = tmp_path / "c.csv"
    write(cases, ["id", "category", "name", "condition", "actual_price"], [["a", "dien-tu", "iphone 12", "Tốt", "9500000"]])
    with_loo = replay(str(cases), ref, leave_one_out=True)[0]
    without = replay(str(cases), ref, leave_one_out=False)[0]
    assert with_loo.optimal > 0 and without.optimal > 0 and with_loo.optimal != without.optimal


def test_replay_reports_no_price_when_nothing_comparable(tmp_path):
    ref = ref_file(tmp_path, [["dien-tu", "iphone 12", "Tốt", "9500000"]])
    cases = tmp_path / "c.csv"
    write(cases, ["id", "category", "name", "condition", "actual_price"], [["a", "dien-tu", "iphone 12", "Tốt", "9500000"]])
    c = replay(str(cases), ref)[0]
    assert c.optimal == 0 and c.confidence == 0  # không đủ dữ liệu thì không bịa số


def test_make_cases_from_reference(tmp_path):
    ref = ref_file(tmp_path, [["xe", "xe dap", "Tốt", "1000000"]])
    out = tmp_path / "out.csv"
    assert make_cases.main(ref, str(out)) == 0
    rows = list(csv.DictReader(open(out, encoding="utf-8")))
    assert rows[0]["actual_price"] == "1000000" and rows[0]["source"] == "leave_one_out_from_reference" and rows[0]["name"] == "xe dap"


# ------------------------------------------------------------ CLI
def recorded(tmp_path, n, optimal, actual):
    p = tmp_path / "r.csv"
    write(p, ["id", "category", "condition", "ai_quick", "ai_optimal", "ai_confidence", "listing_price", "actual_price"],
          [[f"l{i}", "xe", "Tốt", int(optimal * 0.9), optimal, 70, actual, actual] for i in range(n)])
    return str(p)


def test_cli_writes_reports_and_check_exit_codes(tmp_path, capsys):
    out = tmp_path / "rep"
    assert run.main(["recorded", recorded(tmp_path, 25, 1_050_000, 1_000_000), "--out", str(out), "--check"]) == 0
    assert (out / "report.md").exists() and json.loads((out / "report.json").read_text(encoding="utf-8"))["status"] == "pass"
    assert run.main(["recorded", recorded(tmp_path, 25, 1_600_000, 1_000_000), "--check"]) == 1
    assert run.main(["recorded", recorded(tmp_path, 3, 1_600_000, 1_000_000), "--check"]) == 0  # chưa đủ mẫu thì không thất bại
    assert run.main(["recorded", recorded(tmp_path, 25, 1_600_000, 1_000_000)]) == 0  # không có --check thì không đổi mã thoát
