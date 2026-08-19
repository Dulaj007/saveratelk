"""
sources/cbsl.py

Collector for Central Bank of Sri Lanka (CBSL) benchmark rate indicators.

Source: CBSL's official "4.04 Interest Rates - Monthly" statistical table,
linked from https://www.cbsl.gov.lk/en/statistics/statistical-tables/monetary-sector
as a downloadable .xlsx spreadsheet. This is the authoritative published
series for the Average Weighted Deposit Rate (AWDR), Average Weighted Fixed
Deposit Rate (AWFDR), and the policy rate, and is far more reliable to parse
than the bank's PDF monetary policy reviews, which present the same figures
as prose rather than a clean table.

The spreadsheet's download link is re-discovered on every run rather than
hardcoded: CBSL re-publishes this file monthly under a new, date-stamped
filename (e.g. "table4.04_20260609.xlsx"), so a fixed URL would silently
go stale.

Layout notes (confirmed by downloading and inspecting the live file):
  - Column index 1 (B): year. Only populated on the first row of each year;
    blank for subsequent months, so the value must be carried forward
    while scanning rows, the same pattern used for rowspanned HTML tables
    elsewhere in this project.
  - Column index 2 (C): month name.
  - Column index 3 (D): Overnight Policy Rate (OPR). CBSL's current single
    policy rate, populated from late 2023 onward. Column index 4 (E),
    Standing Deposit Facility Rate (SDFR), is used as a fallback for older
    rows where OPR is blank, since SDFR was the operative signalling rate
    before OPR was introduced.
  - Column index 15 (P): AWDR. Column index 16 (Q): AWFDR.

No legal maximum deposit rate ("deposit_cap") is collected: CBSL does not
currently publish one as a standard recurring series. The cap imposed
during 2022/2023 was an emergency directive, not an ongoing published
statistic, so there is nothing reliable to scrape for that indicator yet.
"""

import io
import re
from datetime import UTC, datetime

import openpyxl
from bs4 import BeautifulSoup

from lib.db import existing_cbsl_periods, insert_cbsl
from lib.http import fetch
from lib.robots import is_allowed

STATISTICS_PAGE_URL = "https://www.cbsl.gov.lk/en/statistics/statistical-tables/monetary-sector"

_YEAR_COL, _MONTH_COL, _OPR_COL, _SDFR_COL = 1, 2, 3, 4
_AWDR_COL, _AWFDR_COL = 15, 16

# CBSL's month column is a full month name ("April"), not an abbreviation.
# %B in strptime handles that directly.
_PERIOD_FORMAT = "%B %Y"


def _find_monthly_interest_rates_url() -> str | None:
    """
    Fetch the CBSL monetary-sector statistics page and return the current
    download URL for the "Interest Rates - Monthly" spreadsheet, by matching
    on the link's visible text rather than a fixed, date-stamped filename.
    """
    response = fetch(STATISTICS_PAGE_URL)
    soup = BeautifulSoup(response.text, "html.parser")

    for link in soup.find_all("a", href=True):
        text = link.get_text(strip=True)
        if re.match(r"Interest Rates\s*-\s*Monthly", text, re.IGNORECASE):
            href = link["href"]
            return href if href.startswith("http") else f"https://www.cbsl.gov.lk{href}"
    return None


def _all_rows(xlsx_bytes: bytes) -> list[tuple[str, float | None, float, float]]:
    """
    Parse the spreadsheet and return every (period, policy_rate, awdr, awfdr)
    data row found, oldest first. The full multi-year series CBSL publishes
    in this one file, not just its most recent month.
    """
    workbook = openpyxl.load_workbook(io.BytesIO(xlsx_bytes), data_only=True)
    sheet = workbook[workbook.sheetnames[0]]

    current_year = None
    rows = []

    for row in sheet.iter_rows(values_only=True):
        if row[_MONTH_COL] is None:
            continue
        if row[_YEAR_COL] is not None:
            current_year = row[_YEAR_COL]

        awdr  = row[_AWDR_COL]
        awfdr = row[_AWFDR_COL]
        if not isinstance(awdr, (int, float)) or not isinstance(awfdr, (int, float)):
            continue

        policy_rate = row[_OPR_COL] if isinstance(row[_OPR_COL], (int, float)) else row[_SDFR_COL]
        period = f"{row[_MONTH_COL]} {current_year}"
        rows.append((period, policy_rate, float(awdr), float(awfdr)))

    return rows


def _period_to_date(period: str) -> datetime:
    """The first day of a period like "April 2024"."""
    return datetime.strptime(period, _PERIOD_FORMAT).replace(tzinfo=UTC)


def read_series() -> tuple[str, list[tuple[str, float | None, float, float]]]:
    """
    Download the spreadsheet of the Central Bank.

    Returns:
        Its address and all (period, policy_rate, awdr, awfdr) rows, oldest first. The list is
        empty if the site does not allow the download or the link is gone.
    """
    if not is_allowed(STATISTICS_PAGE_URL):
        return "", []
    url = _find_monthly_interest_rates_url()
    if url is None or not is_allowed(url):
        return "", []
    return url, _all_rows(fetch(url).content)


def collect() -> int:
    """
    Store every month that is not in the database yet. The first run therefore loads the whole
    history, later runs only add a row when the Central Bank has published a new month.

    Returns:
        The number of months in the spreadsheet, so 0 always means that something is wrong.
    """
    url, rows = read_series()
    known = {indicator: existing_cbsl_periods(indicator) for indicator in ("policy_rate", "awdr", "awfdr")}
    for period, policy_rate, awdr, awfdr in rows:
        for indicator, value in (("policy_rate", policy_rate), ("awdr", awdr), ("awfdr", awfdr)):
            if value is not None and period not in known[indicator]:
                insert_cbsl(indicator, float(value), period, url, _period_to_date(period))
    return len(rows)
