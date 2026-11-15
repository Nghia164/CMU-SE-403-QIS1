"""Chạy đánh giá. Ví dụ:

  # Dữ liệu thật xuất từ Backend (admin): giá AI đề xuất lúc đó so với giá bán thực
  python -m evaluation.run recorded ai-quality.csv --out reports/

  # Chạy lại logic định giá hiện tại trên các ca đã biết giá bán (so sánh phiên bản thuật toán)
  python -m evaluation.run replay evaluation/data/replay_cases.csv --reference data/reference_prices.csv --out reports/

Thoát với mã 1 nếu có `--check` và kết quả "chưa đạt" mục tiêu; "chưa đủ mẫu" không làm thất bại."""
from __future__ import annotations

import argparse
import json
import os
import sys

from .metrics import MIN_SAMPLES, check, evaluate, load_recorded, replay, to_markdown


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):  # console Windows mặc định không in được tiếng Việt
        sys.stdout.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Đánh giá chất lượng gợi ý giá của AI")
    ap.add_argument("mode", choices=["recorded", "replay"])
    ap.add_argument("cases", help="file CSV các ca")
    ap.add_argument("--reference", default="data/reference_prices.csv", help="bảng giá tham khảo (chế độ replay)")
    ap.add_argument("--no-leave-one-out", action="store_true", help="replay: giữ cả mẫu trùng giá bán thực (không nên)")
    ap.add_argument("--out", default="", help="thư mục ghi report.md và report.json")
    ap.add_argument("--check", action="store_true", help="thoát mã 1 nếu chưa đạt mục tiêu")
    ap.add_argument("--min-samples", type=int, default=MIN_SAMPLES)
    a = ap.parse_args(argv)

    cases = load_recorded(a.cases) if a.mode == "recorded" else replay(a.cases, a.reference, leave_one_out=not a.no_leave_one_out)
    rep = evaluate(cases)
    status, fails = check(rep, a.min_samples)
    rep["status"], rep["failures"] = status, fails
    md = to_markdown(rep)
    if a.out:
        os.makedirs(a.out, exist_ok=True)
        with open(os.path.join(a.out, "report.md"), "w", encoding="utf-8") as f:
            f.write(md)
        with open(os.path.join(a.out, "report.json"), "w", encoding="utf-8") as f:
            json.dump(rep, f, ensure_ascii=False, indent=2)
    print(md)
    return 1 if (a.check and status == "fail") else 0


if __name__ == "__main__":
    sys.exit(main())
