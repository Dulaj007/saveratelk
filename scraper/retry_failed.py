"""
retry_failed.py

Lightweight retry checker for the SaveRateLK scraper service.

Run once by the second scheduled trigger in ../.github/workflows/scrape.yml
(offset config.RETRY_DELAY_MINUTES after the main run's trigger) rather
than on its own frequent cron, since GitHub Actions bills per run rather
than per idle tick the way a VPS cron job doesn't. On a typical run it
finds nothing due (the main run usually succeeds for every bank) and just
queries an empty/near-empty pending_retries table, with no network
requests to any bank at all. It only ever scrapes a bank when that bank
actually has a due retry queued by main.py's run_bank()/run_cbsl() after a
failure in the main daily run.

This is deliberately a separate script rather than main.py sleeping for
RETRY_DELAY_MINUTES before retrying inline: a blocking sleep would tie up
the main run (and cost workflow minutes for no reason on the common
ticks where nothing failed), whereas a separate scheduled run can be
skipped/cheap independently.

Each due retry is consumed (deleted from pending_retries) before being
attempted, and is passed retry=False, so a second
failure here does not queue another retry. The bank's last successfully
stored rates keep showing in the UI either way; this script's only job is
to give a single bank that had one bad scrape a quick second chance before
falling back to waiting for the next normal run.

Usage:
    python retry_failed.py
"""

import logging
import sys
from datetime import UTC, datetime

from banks import SCRAPERS
from lib.db import delete_pending_retry, get_bank_code, get_due_retries
from main import run_bank, run_cbsl, write_summary

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)-8s %(name)s: %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger("retry_failed")


def main() -> None:
    """
    Process every pending_retries row whose retry_at has arrived.
    """
    due = get_due_retries(datetime.now(UTC))
    results = []
    for retry_id, bank_id in due:
        delete_pending_retry(retry_id)
        if bank_id is None:
            results.append(run_cbsl(retry=False))
            continue
        code = get_bank_code(bank_id)
        if code in SCRAPERS and (result := run_bank(code, retry=False)):
            results.append(result)
    if results:
        write_summary(results)
    logger.info("Retried %d of %d.", len(results), len(due))


if __name__ == "__main__":
    main()
