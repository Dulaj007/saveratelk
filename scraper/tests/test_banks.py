"""Reads short excerpts of the real pages, saved on 25 December 2026."""

import json
from pathlib import Path

from bs4 import BeautifulSoup

from banks import boc, hnb, nationstrust, nsb

PAGES = Path(__file__).parent / "pages"


def page(name: str) -> str:
    return (PAGES / name).read_text(encoding="utf-8")


def pick(records, **wanted):
    return [r for r in records if all(getattr(r, key) == value for key, value in wanted.items())]


def test_hnb_deposits_have_one_rate_for_each_payment():
    records = hnb.parse(json.loads(page("hnb.json")))
    normal = pick(records, product_type="fd", tenure_months=12, notes=None)
    assert {r.interest_payment: r.interest_rate for r in normal} == {"monthly": 9.55, "at-maturity": 10.0}
    # The effective rate in the table only belongs to deposits that pay at the end
    assert pick(normal, interest_payment="monthly")[0].annual_effective_rate is None
    assert pick(records, tenure_months=4)[0].notes == "Special offer, cannot be renewed"
    assert pick(records, tenure_months=12, notes="Senior Citizens rate", interest_payment="at-maturity")[0].interest_rate == 10.5


def test_hnb_leaves_out_loans_without_a_fixed_number():
    loans = pick(hnb.parse(json.loads(page("hnb.json"))), product_type="personal_loan")
    assert [(r.tenure_months, r.interest_rate) for r in loans[:2]] == [(36, 15.0), (36, 16.5)]
    assert all(r.interest_rate > 10 for r in loans)  # "AWPLR + 2.50%" is not a rate


def test_hnb_knows_the_smallest_deposit():
    records = hnb.parse(json.loads(page("hnb.json")))
    account = pick(records, notes="Money Market Savings Account")[0]
    assert (account.interest_rate, account.min_deposit) == (7.5, 500_000)
    assert pick(records, product_type="fd", notes=None)[0].min_deposit == 25_000
    assert pick(records, notes="Senior Citizens rate")[0].min_deposit == 200_000


def test_nationstrust_only_reads_rupees():
    records = nationstrust.parse_deposits(page("nationstrust-deposits.html"))
    assert len(records) == 18
    year = pick(records, tenure_months=12)
    assert [(r.interest_payment, r.interest_rate, r.annual_effective_rate) for r in year] == [
        ("at-maturity", 10.0, 10.0),
        ("monthly", 9.55, 9.98),
    ]


def test_nationstrust_carries_the_product_name_forward():
    records = nationstrust.parse_savings(page("nationstrust-savings.html"))
    assert pick(records, notes="Nations Mega Saver - 10,000,000 and above")[0].interest_rate == 4.75
    assert not [r for r in records if "Foreign" in r.notes]


def test_nsb_keeps_what_makes_an_offer_different():
    soup = BeautifulSoup(page("nsb.html"), "html.parser")
    savings, deposits = nsb._candidate_tables(soup)
    five_years = pick(nsb._parse_rows(deposits, "fd"), tenure_months=60, interest_payment="monthly")
    assert [(r.interest_rate, r.notes) for r in five_years] == [(8.5, None), (9.0, "For retirement benefits")]
    names = [r.notes for r in nsb._parse_rows(savings, "savings")]
    assert "Neo, up to 3.25%" in names and "Ordinary Savings" in names


def test_boc_english_is_found_in_every_position():
    assert boc._extract_english("සාමාන්‍ය ඉතුරුම් சாதாரண சேமிப்பு Ordinary Savings") == "Ordinary Savings"
    assert boc._extract_english("Up to 10 years අවුරුදු 10 දක්වා 10 ஆண்டுகள் வரை") == "Up to 10 years"
    assert boc._extract_english("BOC Housing Loan BOC නිවාස ණය") == "BOC Housing Loan"
    assert boc._extract_english("14.00%") == "14.00%"


def test_boc_reads_the_longest_term_of_a_loan():
    soup = BeautifulSoup(page("boc.html"), "html.parser")
    loans = pick(boc._parse_housing_loan_table(boc._find_table_after_heading(soup, "Housing Loans")), interest_rate=15.0)
    assert {r.tenure_months for r in loans} == {180}  # "10 years to 15 Years"
    assert boc._longest_term("Above 15 years") is None


def test_boc_marks_rates_for_senior_citizens():
    records = boc._parse_fd_table(boc._find_fd_table(BeautifulSoup(page("boc.html"), "html.parser")))
    seniors = pick(records, notes="Senior Citizens rate", interest_payment="at-maturity")
    assert [(r.tenure_months, r.interest_rate) for r in seniors] == [(12, 8.5)]
