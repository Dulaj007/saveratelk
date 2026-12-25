"""
Small corrections that apply to every bank.
"""

from dataclasses import replace

from lib.models import RateRecord

# Card interest is 20 to 30 percent a year. A number this low can only be meant per month.
_HIGHEST_MONTHLY_CARD_RATE = 6.0


def normalize(record: RateRecord) -> RateRecord:
    """Card rates are often published per month. Store them per year, like everything else."""
    if record.product_type == "card" and record.interest_rate < _HIGHEST_MONTHLY_CARD_RATE:
        return replace(record, interest_rate=round(record.interest_rate * 12, 2), notes=f"{record.interest_rate:g}% a month")
    return record
