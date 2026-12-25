import pytest

import main
from lib import http
from lib.db import normalize_dsn
from lib.models import RateRecord
from lib.validate import filter_valid


def record(product_type="fd", rate=10.0, **more) -> RateRecord:
    return RateRecord(bank_code="test", product_type=product_type, interest_rate=rate, source_url="https://example.com", **more)


def test_impossible_rates_are_left_out():
    wrong = [
        record(rate=1200), record(rate=-1), record("card", 90), record("gold"),
        record(tenure_months=0), record(tenure_months=2026), record(annual_effective_rate=99),
    ]
    valid, rejected = filter_valid([record(tenure_months=12), *wrong])
    assert len(valid) == 1 and rejected == len(wrong)


def test_monthly_card_rates_become_yearly():
    (monthly, yearly), _ = filter_valid([record("card", 2.3), record("card", 28.0, notes="Gold")])
    assert (monthly.interest_rate, monthly.notes) == (27.6, "2.3% a month")
    assert (yearly.interest_rate, yearly.notes) == (28.0, "Gold")


def test_database_address_always_asks_for_encryption():
    address = normalize_dsn("postgresql://me:secret@host/db?sslmode=verify-full&connect_timeout=5")
    assert "sslmode=require" in address and "connect_timeout=5" in address
    assert normalize_dsn("postgresql://localhost/test") == "postgresql://localhost/test"


@pytest.fixture
def database(monkeypatch):
    """Replaces everything that would be written."""
    log = {"runs": [], "retries": [], "rates": []}
    monkeypatch.setattr(main, "get_bank_id", lambda code: 7)
    monkeypatch.setattr(main, "has_pending_retry", lambda bank_id: False)
    monkeypatch.setattr(main, "insert_pending_retry", lambda bank_id, at: log["retries"].append(bank_id))
    monkeypatch.setattr(main, "insert_rates", lambda records, bank_id: log["rates"].extend(records))
    monkeypatch.setattr(main, "insert_scrape_run", lambda **run: log["runs"].append(run))
    return log


def test_a_page_without_rates_is_a_failure(database, monkeypatch):
    monkeypatch.setitem(main.SCRAPERS, "test", lambda: [])
    result = main.run_bank("test")
    assert "layout" in result.error
    assert database["runs"][0]["status"] == "failed" and database["retries"] == [7]


def test_a_second_failure_is_not_queued_again(database, monkeypatch):
    def broken():
        raise RuntimeError("no connection")

    monkeypatch.setitem(main.SCRAPERS, "test", broken)
    assert main.run_bank("test", retry=False).error == "no connection"
    assert database["retries"] == []


def test_good_rates_are_stored(database, monkeypatch):
    monkeypatch.setitem(main.SCRAPERS, "test", lambda: [record(), record(rate=99)])
    assert main.run_bank("test").records == 1
    assert len(database["rates"]) == 1 and database["runs"][0]["status"] == "ok"


@pytest.mark.parametrize(("failing", "code"), [(1, 0), (2, 1)])
def test_the_run_turns_red_when_half_of_the_banks_fail(database, monkeypatch, tmp_path, failing, code):
    banks = {f"bank{i}": (lambda i=i: [] if i < failing else [record()]) for i in range(3)}
    monkeypatch.setattr(main, "SCRAPERS", banks)
    monkeypatch.setattr(main.cbsl, "collect", lambda: 3)
    monkeypatch.setattr("sys.argv", ["main.py"])
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(tmp_path / "summary.md"))
    assert main.main() == code
    assert (tmp_path / "summary.md").read_text(encoding="utf-8").count("\n") == 6


def test_a_check_for_browsers_is_named_as_the_reason(monkeypatch):
    answer = http.Response()
    answer.status_code, answer._content = 202, b""
    answer.headers["x-amzn-waf-action"] = "challenge"
    monkeypatch.setattr(http.requests, "get", lambda *_, **__: answer)
    with pytest.raises(http.BotCheck, match="check for browsers"):
        http.fetch("https://bank.example/rates", delay=0)
