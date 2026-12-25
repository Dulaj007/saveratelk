"""
Collects the rates of all banks and the figures of the Central Bank, and stores them.

    python main.py                     all banks
    python main.py hnb boc             only these
    python main.py --dry-run hnb       print the rates, needs no database

Runs once a day, see ../.github/workflows/scrape.yml. Every run adds new rows, nothing is
changed or deleted. A bank that fails does not stop the others. Its last rates stay on the
site with their date, and it gets one more try later (see retry_failed.py).
"""

import argparse
import logging
import os
import sys
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from banks import SCRAPERS
from config import RETRY_DELAY_MINUTES
from lib.db import get_bank_id, has_pending_retry, insert_pending_retry, insert_rates, insert_scrape_run
from lib.validate import filter_valid
from sources import cbsl

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)-8s %(name)s: %(message)s",
    handlers=[logging.StreamHandler(sys.stdout), logging.FileHandler("scraper.log", encoding="utf-8")],
)
logger = logging.getLogger("main")


class NothingFound(Exception):
    """A page was loaded, but no rate could be read. Mostly the bank has changed its page."""


@dataclass
class Result:
    name: str
    records: int = 0
    error: str | None = None


def _run(name: str, bank_id: int | None, collect, retry: bool) -> Result:
    """
    Call collect(), which stores its rates and returns how many there were. Writes the outcome
    to scrape_runs. If it failed and retry is set, one more try is queued.
    """
    logger.info("--- %s ---", name)
    started_at = datetime.now(UTC)
    result = Result(name)
    try:
        result.records = collect()
        if not result.records:
            raise NothingFound("The page has no rates that can be read. Its layout may have changed.")
        logger.info("%s: stored %d rates.", name, result.records)
    except Exception as error:
        result.error = str(error) or type(error).__name__
        logger.error("%s failed: %s", name, result.error, exc_info=not isinstance(error, NothingFound))

    insert_scrape_run(
        bank_id=bank_id,
        status="failed" if result.error else "ok",
        records_found=result.records,
        error_message=result.error,
        started_at=started_at,
        finished_at=datetime.now(UTC),
    )
    if result.error and retry and not has_pending_retry(bank_id):
        insert_pending_retry(bank_id, datetime.now(UTC) + timedelta(minutes=RETRY_DELAY_MINUTES))
    return result


def run_bank(code: str, retry: bool = True) -> Result | None:
    """Collect one bank. Returns None if the bank is not active in the database."""
    bank_id = get_bank_id(code)
    if bank_id is None:
        logger.warning("%s is not in the database or not active, skipping.", code)
        return None

    def collect() -> int:
        records, _rejected = filter_valid(SCRAPERS[code]())
        if records:
            insert_rates(records, bank_id)
        return len(records)

    return _run(code, bank_id, collect, retry)


def run_cbsl(retry: bool = True) -> Result:
    """Collect the national averages of the Central Bank."""
    return _run("cbsl", None, cbsl.collect, retry)


def write_summary(results: list[Result]) -> None:
    """A table on the page of the GitHub Actions run, so nobody has to read the log."""
    path = os.getenv("GITHUB_STEP_SUMMARY")
    if not path:
        return
    lines = ["| Bank | Rates | Problem |", "| --- | ---: | --- |"]
    lines += [f"| {r.name} | {r.records} | {(r.error or '').replace('|', ' ')[:200]} |" for r in results]
    with open(path, "a", encoding="utf-8") as file:
        file.write("\n".join(lines) + "\n")


def dry_run(codes: list[str]) -> int:
    """Print what would be stored. Used while writing or repairing a bank module."""
    failed = 0
    for code in codes:
        try:
            records, rejected = filter_valid(SCRAPERS[code]())
        except Exception as error:
            print(f"{code}: {error}")
            failed += 1
            continue
        print(f"{code}: {len(records)} rates, {rejected} rejected")
        for r in records:
            term = f"{r.tenure_months} months" if r.tenure_months else ""
            print(f"  {r.product_type:<15}{term:<11}{r.interest_rate:>7.3f}%  {r.interest_payment or '':<14}{r.notes or ''}")
        failed += not records
    return 1 if failed else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("banks", nargs="*", metavar="bank", help=f"one or more of: {', '.join(SCRAPERS)}")
    parser.add_argument("--dry-run", action="store_true", help="print the rates instead of storing them")
    options = parser.parse_args()
    unknown = set(options.banks) - set(SCRAPERS)
    if unknown:
        parser.error(f"unknown bank: {', '.join(sorted(unknown))}")

    codes = options.banks or list(SCRAPERS)
    if options.dry_run:
        return dry_run(codes)

    results = [result for code in codes if (result := run_bank(code))]
    if not options.banks:
        results.append(run_cbsl())
    write_summary(results)

    failed = [result.name for result in results if result.error]
    logger.info("Done: %d ok, %d failed %s", len(results) - len(failed), len(failed), failed or "")
    # One bank being down is normal. If half of them fail, the run should turn red
    return 1 if len(failed) * 2 >= len(results) else 0


if __name__ == "__main__":
    sys.exit(main())
