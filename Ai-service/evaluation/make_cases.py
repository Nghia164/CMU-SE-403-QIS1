"""Tạo bộ ca replay từ bảng giá tham khảo: mỗi dòng của bảng thành một ca có `actual_price` bằng giá của dòng đó.

  python -m evaluation.make_cases data/reference_prices.csv evaluation/data/replay_cases.csv

**Đây không phải giá bán thực.** Mỗi ca được chấm bằng các dòng *còn lại* của bảng (leave-one-out), nên kết quả chỉ cho biết
phương pháp định giá có nhất quán với chính bảng tham khảo hay không và AI phủ được bao nhiêu mặt hàng. Muốn đánh giá độ chính xác
thật, dùng chế độ `recorded` với dữ liệu xuất từ Backend (docs/AI-EVALUATION.md)."""
from __future__ import annotations

import csv
import sys


def main(src: str, dst: str) -> int:
    if hasattr(sys.stdout, "reconfigure"):  # console Windows mặc định không in được tiếng Việt
        sys.stdout.reconfigure(encoding="utf-8")
    with open(src, encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    with open(dst, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "category", "name", "brand", "model", "condition", "actual_price", "listing_price", "source"])
        for i, r in enumerate(rows, 1):
            w.writerow([f"ref-{i:03d}", r["category"], r["keywords"], "", "", r.get("condition", ""), r["price"], "", "leave_one_out_from_reference"])
    print(f"đã ghi {len(rows)} ca vào {dst}")
    return 0


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print(__doc__)
        sys.exit(2)
    sys.exit(main(sys.argv[1], sys.argv[2]))
