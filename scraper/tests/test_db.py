"""Runs against a real, empty Postgres. Skipped when TEST_DATABASE_URL is not set."""

import os
from datetime import UTC, datetime, timedelta

import psycopg2
import pytest

import init_db
from lib import db
from lib.models import RateRecord

URL = os.getenv("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(not URL, reason="TEST_DATABASE_URL is not set")


@pytest.fixture(autouse=True)
def connection(monkeypatch):
    """Gives every test the schema and the banks, but no rates."""
    monkeypatch.setattr(db, "DATABASE_URL", URL)
    monkeypatch.setattr(db, "_conn", None)
    conn = db.get_connection()
    for path in (init_db.SCHEMA_SQL, init_db.SEED_SQL):
        init_db.run_sql(conn, init_db.read_sql(path), path)
    init_db.run_sql(conn, "TRUNCATE rates, scrape_runs, pending_retries, cbsl_benchmarks", "clean tables")
    yield conn
    conn.close()


def count(conn, table: str) -> int:
    with conn.cursor() as cur:
        cur.execute(f"SELECT COUNT(*) FROM {table}")
        return cur.fetchone()[0]


def record(product_type="fd", **more) -> RateRecord:
    return RateRecord(bank_code="hnb", product_type=product_type, interest_rate=10, source_url="https://example.com", **more)


def test_a_bank_is_stored_completely_or_not_at_all(connection):
    bank = db.get_bank_id("hnb")
    with pytest.raises(psycopg2.errors.CheckViolation):
        db.insert_rates([record(), record("gold")], bank)
    # The connection works again after the error, and the good rate of the broken bank is gone
    assert count(db.get_connection(), "rates") == 0
    db.insert_rates([record(tenure_months=12), record("savings", notes="Ordinary")], bank)
    assert count(connection, "rates") == 2


def test_a_bank_that_is_switched_off_is_not_found(connection):
    init_db.run_sql(connection, "UPDATE banks SET is_active = FALSE WHERE code = 'dfcc'", "switch off")
    assert db.get_bank_id("dfcc") is None
    init_db.run_sql(connection, "UPDATE banks SET is_active = TRUE WHERE code = 'dfcc'", "switch on")
    assert db.get_bank_code(db.get_bank_id("dfcc")) == "dfcc"


def test_a_retry_waits_for_its_time():
    now = datetime.now(UTC)
    bank = db.get_bank_id("hnb")
    db.insert_pending_retry(bank, now + timedelta(minutes=20))
    db.insert_pending_retry(None, now - timedelta(minutes=1))
    assert db.has_pending_retry(bank) and db.has_pending_retry(None)
    due = db.get_due_retries(now)
    assert [bank_id for _, bank_id in due] == [None]
    db.delete_pending_retry(due[0][0])
    assert not db.has_pending_retry(None)


def test_central_bank_months_are_stored_once(monkeypatch):
    from sources import cbsl

    months = [("September 2026", 7.75, 7.1, 8.9), ("October 2026", 7.75, 7.2, 9.0)]
    monkeypatch.setattr(cbsl, "read_series", lambda: ("https://example.com/table.xlsx", months[:1]))
    assert cbsl.collect() == 1
    monkeypatch.setattr(cbsl, "read_series", lambda: ("https://example.com/table.xlsx", months))
    assert cbsl.collect() == 2
    assert count(db.get_connection(), "cbsl_benchmarks") == 6
