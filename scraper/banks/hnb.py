"""
Hatton National Bank.

https://www.hnb.lk/interest-rates is drawn by JavaScript, but the numbers come from a public
JSON address that the page asks itself. It is a tree of categories, sub categories and
"divisions". Each division has one table, stored as JSON inside a string:

    {"columns": ["Period", "Monthly", ..., "Maturity", "Annual Effective Rate"],
     "rows": [["12 Months", "9.55%", ..., "10.00%", "10.00%"]]}

Loans with a floating rate are only given as "AWPLR + 2.50%", and leasing only as a monthly
rental. Neither is an interest rate, so both are left out.
"""

import json
import re

from lib.http import fetch
from lib.models import RateRecord
from lib.robots import is_allowed

BANK_CODE = "hnb"
RATES_URL = "https://www.hnb.lk/interest-rates"
API_URL = "https://venus.hnb.lk/api/get_interest_rates_contents"

_MONTHS = re.compile(r"(\d+)\s*Months?\b", re.IGNORECASE)
_PERCENT = re.compile(r"(\d+(?:\.\d+)?)\s*%")
_MINIMUM = re.compile(r"minimum (?:initial )?deposit[^\d]*(\d[\d,]*)", re.IGNORECASE)

_PAYMENTS = {
    "monthly": "monthly",
    "quarterly": "quarterly",
    "semi annually": "semi-annually",
    "annually": "annually",
    "maturity": "at-maturity",
    "rate": "at-maturity",  # Special deposits have one rate only
}

# Title of the division -> notes that tell the offer apart from the normal one
_DEPOSITS = {
    "Fixed Deposits": None,
    "Special Fixed Deposits": "Special offer, cannot be renewed",
    "Senior Citizen Fixed Deposits": "Senior Citizens rate",
}
# Tables with one row for each account, or one row for each balance of the same account
_ACCOUNTS = ["Savings Accounts", "Net Saver Savings Account (E-Savings)", "Money Market Savings"]
_TIERED_ACCOUNTS = ["HNB Savings +", "E-Saver +"]
_LOANS = {"HNB Home Loans": "housing_loan", "Personal Loan": "personal_loan"}


def _tables(data: dict) -> dict[str, dict]:
    """English tables by title. If a title is used twice, the first one with percentages counts."""
    found: dict[str, dict] = {}
    for category in data["data"]:
        for sub_category in category["subCategories"]:
            for division in sub_category["divisions"]:
                title = division["en"]["title"].strip()
                for entry in division.get("tableData") or []:
                    table = json.loads(entry["en"])
                    if title not in found and "%" in entry["en"]:
                        found[title] = table
    return found


def _minimums(data: dict) -> dict[str, float]:
    """Smallest deposits by title, from descriptions like "Minimum initial deposit amount is Rs. 500,000/-"."""
    found = {}
    for category in data["data"]:
        for sub_category in category["subCategories"]:
            for division in sub_category["divisions"]:
                match = _MINIMUM.search(division["en"].get("description") or "")
                if match:
                    found[division["en"]["title"].strip()] = float(match.group(1).replace(",", ""))
    return found


def _percent(cell: str) -> float | None:
    match = _PERCENT.search(cell)
    return float(match.group(1)) if match and "awplr" not in cell.lower() else None


def _deposits(table: dict, notes: str | None, minimum: float | None = None) -> list[RateRecord]:
    """One row for each term, and one column for each way of paying the interest."""
    columns = [column.strip().lower() for column in table["columns"]]
    effective = next((i for i, column in enumerate(columns) if "effective" in column or column == "aer"), None)
    records = []
    for row in table["rows"]:
        months = _MONTHS.search(row[0])
        if not months:
            continue
        for i, column in enumerate(columns):
            rate = _percent(row[i]) if column in _PAYMENTS else None
            if rate is None:
                continue
            payment = _PAYMENTS[column]
            records.append(RateRecord(
                bank_code=BANK_CODE,
                product_type="fd",
                interest_rate=rate,
                source_url=RATES_URL,
                tenure_months=int(months.group(1)),
                # The effective rate in the table belongs to deposits that pay at the end
                annual_effective_rate=_percent(row[effective]) if effective and payment == "at-maturity" else None,
                min_deposit=minimum,
                interest_payment=payment,
                notes=notes,
            ))
    return records


def _savings(table: dict, account: str | None = None, minimum: float | None = None) -> list[RateRecord]:
    """Name or balance, rate, effective rate."""
    records = []
    for label, rate_text, *rest in table["rows"]:
        rate = _percent(rate_text)
        if rate is None:
            continue
        label = " ".join(label.split())
        records.append(RateRecord(
            bank_code=BANK_CODE,
            product_type="savings",
            interest_rate=rate,
            source_url=RATES_URL,
            annual_effective_rate=_percent(rest[0]) if rest else None,
            min_deposit=minimum,
            notes=f"{account} - {label}" if account else label,
        ))
    return records


def _loans(table: dict, product_type: str) -> list[RateRecord]:
    """Type, term, and one rate for each group of customers."""
    records = []
    for loan_type, term, *rates in table["rows"]:
        if loan_type.strip().lower() != "fixed":
            continue
        years = re.findall(r"\d+", term)
        for customers, cell in zip(table["columns"][2:], rates, strict=False):
            rate = _percent(cell)
            if rate is None or not years:
                continue
            group = "salary to HNB" if "salary smart/" in customers.lower() else "other customers"
            records.append(RateRecord(
                bank_code=BANK_CODE,
                product_type=product_type,
                interest_rate=rate,
                source_url=RATES_URL,
                tenure_months=int(years[-1]) * 12,
                notes=f"{term.strip()}, {group}",
            ))
    return records


def _education(table: dict) -> list[RateRecord]:
    records = []
    for term, *rates in table["rows"]:
        years = re.findall(r"\d+", term)
        for grace, cell in zip(("with grace period", "without grace period"), rates, strict=False):
            rate = _percent(cell)
            if rate is None or not years:
                continue
            records.append(RateRecord(
                bank_code=BANK_CODE,
                product_type="education_loan",
                interest_rate=rate,
                source_url=RATES_URL,
                tenure_months=int(years[-1]) * 12,
                notes=f"{term.strip()}, {grace}",
            ))
    return records


def parse(data: dict) -> list[RateRecord]:
    tables = _tables(data)
    minimums = _minimums(data)
    records: list[RateRecord] = []
    for title, notes in _DEPOSITS.items():
        if title in tables:
            records += _deposits(tables[title], notes, minimums.get(title))
    for title in _ACCOUNTS:
        if title in tables:
            records += _savings(tables[title], minimum=minimums.get(title))
    for title in _TIERED_ACCOUNTS:
        if title in tables:
            records += _savings(tables[title], title)
    for title, product_type in _LOANS.items():
        if title in tables:
            records += _loans(tables[title], product_type)
    if "Education Loans" in tables:
        records += _education(tables["Education Loans"])
    if "Pawning" in tables:
        records += [
            RateRecord(bank_code=BANK_CODE, product_type="pawning", interest_rate=rate, source_url=RATES_URL, notes=label.strip())
            for label, cell in tables["Pawning"]["rows"]
            if (rate := _percent(cell)) is not None
        ]
    return records


def scrape() -> list[RateRecord]:
    if not is_allowed(API_URL):
        return []
    return parse(fetch(API_URL).json())
