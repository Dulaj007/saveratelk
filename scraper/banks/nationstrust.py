"""
Nations Trust Bank.

Fixed deposits and savings accounts are plain HTML tables on two pages. (The PDF that was read
before gets a new address with every change, and has no deposits anymore.)

Fixed deposits have one column for each term, and cells like "9.55% (AER 9.98)". The currency
is only written in the first row of its block, so it is carried forward. Only LKR is kept.
"""

import re

from bs4 import BeautifulSoup

from lib.http import fetch
from lib.models import RateRecord
from lib.robots import is_allowed

BANK_CODE = "nationstrust"
DEPOSITS_URL = "https://www.nationstrust.com/deposit-interest-rates"
SAVINGS_URL = "https://www.nationstrust.com/savings-rates"

_MONTHS = re.compile(r"(\d+)\s*Months?", re.IGNORECASE)
_RATE = re.compile(r"(\d+(?:\.\d+)?)\s*%(?:\s*\(AER\s*(\d+(?:\.\d+)?))?", re.IGNORECASE)
_PAYMENTS = {"maturity": "at-maturity", "monthly": "monthly", "annually": "annually"}


def _cells(row) -> list[str]:
    return [cell.get_text(" ", strip=True) for cell in row.find_all(["td", "th"])]


def parse_deposits(html: str) -> list[RateRecord]:
    records = []
    for table in BeautifulSoup(html, "html.parser").find_all("table"):
        rows = [_cells(row) for row in table.find_all("tr")]
        if not rows or rows[0][:1] != ["Currency"]:
            continue
        terms = [_MONTHS.search(label) for label in rows[0][2:]]
        currency = None
        for cells in rows[1:]:
            if len(cells) == len(rows[0]):
                currency, *cells = cells
            if currency != "LKR" or not cells:
                continue
            payment = next((value for word, value in _PAYMENTS.items() if word in cells[0].lower()), None)
            for term, cell in zip(terms, cells[1:], strict=False):
                rate = _RATE.search(cell)
                if not term or not rate:
                    continue
                records.append(RateRecord(
                    bank_code=BANK_CODE,
                    product_type="fd",
                    interest_rate=float(rate.group(1)),
                    source_url=DEPOSITS_URL,
                    tenure_months=int(term.group(1)),
                    annual_effective_rate=float(rate.group(2)) if rate.group(2) else None,
                    interest_payment=payment,
                ))
    return records


def parse_savings(html: str) -> list[RateRecord]:
    """Product, tier, balance, rate, effective rate. The product is only in the first row of its tiers."""
    records = []
    for table in BeautifulSoup(html, "html.parser").find_all("table"):
        product = None
        for cells in (_cells(row) for row in table.find_all("tr")):
            if len(cells) == 5:
                product, *cells = cells
            if len(cells) != 4 or not product or "foreign currency" in product.lower():
                continue
            _tier, balance, rate_text, effective_text = cells
            rate = _RATE.search(rate_text)
            effective = _RATE.search(effective_text)
            if not rate:
                continue
            records.append(RateRecord(
                bank_code=BANK_CODE,
                product_type="savings",
                interest_rate=float(rate.group(1)),
                source_url=SAVINGS_URL,
                annual_effective_rate=float(effective.group(1)) if effective else None,
                notes=f"{product} - {balance}" if balance else product,
            ))
    return records


def scrape() -> list[RateRecord]:
    records: list[RateRecord] = []
    if is_allowed(DEPOSITS_URL):
        records += parse_deposits(fetch(DEPOSITS_URL).text)
    if is_allowed(SAVINGS_URL):
        records += parse_savings(fetch(SAVINGS_URL).text)
    return records
