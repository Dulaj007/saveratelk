"""
Writes the rates of today to web/data/sample.json.

The website uses this file when it has no database, so it can be developed and tested without
one. Run it again when a bank module returns something new:

    python export_sample.py [banks]

A bank that cannot be read keeps the rates and the date it already has in the file.
"""

import json
import logging
import sys
from datetime import UTC, datetime
from pathlib import Path

from banks import SCRAPERS
from lib.models import RateRecord
from lib.validate import filter_valid

TARGET = Path(__file__).parent.parent / "web" / "data" / "sample.json"

FIELDS = (
    "product_type", "tenure_months", "interest_rate", "annual_effective_rate",
    "min_deposit", "interest_payment", "notes", "source_url",
)


def to_row(record: RateRecord) -> dict:
    """Leaves out empty fields, the file is read by people too."""
    return {field: value for field in FIELDS if (value := getattr(record, field)) is not None}


def main() -> None:
    logging.basicConfig(level=logging.WARNING)
    data = json.loads(TARGET.read_text(encoding="utf-8")) if TARGET.exists() else {"banks": {}, "history": []}
    for code in sys.argv[1:] or SCRAPERS:
        try:
            records, _rejected = filter_valid(SCRAPERS[code]())
        except Exception as error:
            print(f"{code}: {error}")
            continue
        print(f"{code}: {len(records)} rates")
        if records:
            now = datetime.now(UTC).isoformat(timespec="seconds")
            data["banks"][code] = {"collected": now, "rates": [to_row(record) for record in records]}

    TARGET.parent.mkdir(exist_ok=True)
    TARGET.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
