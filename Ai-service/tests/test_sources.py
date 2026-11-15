"""B13: chính sách nguồn giá (BC-7): chỉ nguồn khai báo hợp lệ mới đăng ký được, có giới hạn tần suất, CSV có nguồn và ngày."""
from datetime import date

import pytest

from app.agents import (SOURCE_ACCESS, Context, CsvReferenceSource, PriceResearchAgent, SourcePolicyError, validate_source)
from app.core import PriceSample, Product
from test_ai import StubGateway, req, stats


class Src:
    name = "Nguồn thử"
    access = "official_api"
    terms_ref = "docs/PRICE-SOURCES.md#thử"
    min_interval = 2.0

    def __init__(self):
        self.calls = 0

    def fetch(self, product):
        self.calls += 1
        return [PriceSample(source=self.name, title="t", price=1_000_000)]


def with_attr(**kw):
    s = Src()
    for k, v in kw.items():
        setattr(s, k, v)
    return s


# ------------------------------------------------------------ chính sách đăng ký
def test_valid_source_registers():
    validate_source(Src())
    PriceResearchAgent(StubGateway(), [Src(), CsvReferenceSource("")])


def test_scraping_is_not_an_allowed_access_type():
    assert "scraping" not in SOURCE_ACCESS and "scrape" not in SOURCE_ACCESS
    with pytest.raises(SourcePolicyError):
        validate_source(with_attr(access="scraping"))


@pytest.mark.parametrize("bad", [dict(access=""), dict(access="unknown"), dict(terms_ref=""), dict(min_interval=-1), dict(min_interval=None)])
def test_source_without_valid_declaration_is_rejected(bad):
    with pytest.raises(SourcePolicyError):
        PriceResearchAgent(StubGateway(), [with_attr(**bad)])


def test_source_missing_attributes_entirely_is_rejected():
    class Legacy:  # kiểu nguồn cũ, chỉ có name và fetch
        name = "Cũ"

        def fetch(self, product):
            return []

    with pytest.raises(SourcePolicyError):
        PriceResearchAgent(StubGateway(), [Legacy()])


def test_external_source_must_have_rate_limit():
    with pytest.raises(SourcePolicyError):
        validate_source(with_attr(access="official_api", min_interval=0))
    with pytest.raises(SourcePolicyError):
        validate_source(with_attr(access="written_permission", min_interval=0))
    validate_source(with_attr(access="own_data", min_interval=0))  # dữ liệu cục bộ thì không cần
    validate_source(with_attr(access="manual_survey", min_interval=0))


# ------------------------------------------------------------ giới hạn tần suất
def test_rate_limit_spaces_calls_per_source():
    now = [100.0]
    slept = []

    def sleep(sec):
        slept.append(round(sec, 3))
        now[0] += sec

    src = Src()
    agent = PriceResearchAgent(StubGateway(stats()), [src], clock=lambda: now[0], sleep=sleep)
    p = Product(name="iPhone 12", category="dien-tu")
    for _ in range(3):
        agent.run(Context(req=req(), product=p))
        now[0] += 0.5  # giữa hai lần gọi chỉ trôi 0,5 giây
    assert src.calls == 3
    assert slept == [1.5, 1.5]  # lần đầu không chờ; các lần sau chờ cho đủ min_interval 2 giây


def test_rate_limit_not_applied_when_interval_zero():
    slept = []
    src = with_attr(access="own_data", min_interval=0.0)
    agent = PriceResearchAgent(StubGateway(stats()), [src], sleep=slept.append)
    for _ in range(3):
        agent.run(Context(req=req(), product=Product(name="x", category="khac")))
    assert slept == []


# ------------------------------------------------------------ CSV có nguồn và ngày
def write_csv(tmp_path, rows, header="category,keywords,condition,price,source,collected_on"):
    f = tmp_path / "p.csv"
    f.write_text(header + "\n" + "\n".join(rows) + "\n", encoding="utf-8")
    return str(f)


def test_csv_declares_manual_survey():
    s = CsvReferenceSource("")
    assert s.access == "manual_survey" and s.terms_ref.startswith("docs/PRICE-SOURCES.md") and s.min_interval == 0


def test_csv_uses_row_source_label(tmp_path):
    path = write_csv(tmp_path, ["dien-tu,iphone 12,Tốt,9500000,Khảo sát nhóm 10/2026,2026-10-15"])
    got = CsvReferenceSource(path, today=date(2026, 11, 10)).fetch(Product(name="iPhone 12", category="dien-tu"))
    assert [g.source for g in got] == ["Khảo sát nhóm 10/2026"]


def test_csv_falls_back_to_default_label(tmp_path):
    path = write_csv(tmp_path, ["dien-tu,iphone 12,Tốt,9500000,,"])
    got = CsvReferenceSource(path).fetch(Product(name="iPhone 12", category="dien-tu"))
    assert got[0].source == "Dữ liệu tham khảo"


def test_csv_drops_stale_rows(tmp_path):
    path = write_csv(tmp_path, ["dien-tu,iphone 12,Tốt,9500000,x,2024-01-01", "dien-tu,iphone 12,Khá,8500000,x,2026-09-01"])
    got = CsvReferenceSource(path, max_age_days=365, today=date(2026, 11, 10)).fetch(Product(name="iPhone 12", category="dien-tu"))
    assert [g.price for g in got] == [8_500_000]


def test_csv_ignores_rows_with_bad_date_but_keeps_undated(tmp_path):
    path = write_csv(tmp_path, ["dien-tu,iphone 12,Tốt,9500000,x,không-phải-ngày", "dien-tu,iphone 12,Khá,8500000,x,"])
    src = CsvReferenceSource(path, today=date(2026, 11, 10))
    assert [g.price for g in src.fetch(Product(name="iPhone 12", category="dien-tu"))] == [8_500_000]
    assert src.undated == 1


def test_csv_old_format_without_new_columns_still_works(tmp_path):
    f = tmp_path / "old.csv"
    f.write_text("category,keywords,condition,price\ndien-tu,iphone 12,Tốt,9500000\n", encoding="utf-8")
    got = CsvReferenceSource(str(f)).fetch(Product(name="iPhone 12", category="dien-tu"))
    assert len(got) == 1 and got[0].source == "Dữ liệu tham khảo"
