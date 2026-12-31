# SaveRateLK

**[saveratelk.vercel.app](https://saveratelk.vercel.app)** shows what your savings can earn at the banks of Sri Lanka.

You type in an amount, and the site prints it as a banknote: the interest in rupees, the bank that pays it and the day you
get your money back. A program reads the public rate pages of eleven banks every morning, so nobody has to open eleven
websites and compare percentages.

![Somebody uses the site with a mouse: another amount and term change the banknote, then come the banks, savings, loans, and the change from the dark to the bright theme](docs/film.webp)

## What it does

- **Fixed deposits** for every term from 1 month to 5 years, with interest at the end or every month, rates for seniors and
  the result after tax. If a term close to yours pays clearly more, the site tells you.
- **Honest numbers for long terms.** 13 % for 5 years sounds great, but without interest on the interest it is the same as
  10.53 % a year. The chart shows both.
- **Deposit insurance.** Only 1.1 million rupees for each person and bank are insured. For bigger amounts you see how to
  split the money.
- **Savings accounts** by balance and by saver: adults, children, young people, women and seniors.
- **Loans and cards** with the monthly instalment, for the best customers and for everybody else.
- **Every bank on its own page**, with all its rates and how they changed since June 2026.
- **Free data** as [JSON](https://saveratelk.vercel.app/api/rates) and [CSV](https://saveratelk.vercel.app/api/rates?format=csv).
- **Light and dark.** The site follows your browser, and a button changes it. At night the notes look like real ones under an
  ultraviolet lamp.
- Every choice is part of the address, so you can send your comparison to somebody.

![The same page in the light and the dark theme](docs/dark.webp)

| Bank by bank | Loans |
| --- | --- |
| ![Nine banks ranked by the interest for one year](docs/ranking.webp) | ![Monthly instalment of a personal loan](docs/loans.webp) |
| **All banks in one table** | **One bank with all rates** |
| ![Table of deposit rates with the best of each term marked](docs/banks.webp) | ![Rates of DFCC Bank by term and payout](docs/bank.webp) |

![Four pages on a phone](docs/phones.webp)

## How it works

```
 pages of the banks            Postgres               website
 ┌───────────────┐  once a   ┌───────────┐  once an  ┌──────────────┐
 │ HTML, JSON or │  day      │ one row   │  hour     │ Next.js      │
 │ JavaScript    ├──────────►│ per rate  ├──────────►│ static pages │
 └───────────────┘  scraper/ │ and day   │  web/     └──────────────┘
                             └───────────┘
```

| Folder | What is in it |
| --- | --- |
| `scraper/` | Python. One module for each bank in `banks/`, the checks and the database code in `lib/` |
| `db/` | The tables and the list of banks |
| `web/` | Next.js and TypeScript. All calculations are plain functions in `lib/`, with tests |
| `.github/workflows/` | `scrape.yml` runs every day, `ci.yml` checks every pull request |

Some rules that keep the numbers right:

- Rates are only added, never changed, so the history stays complete.
- Only the last successful reading of a bank counts. A deposit that the bank has stopped offering disappears from the site.
- A page without any rates counts as a failure. It mostly means that the bank has a new layout.
- A bank that could not be read for a week is not compared any more. Its page shows the last known rates and their date.
- The scraper says who it is, waits between two pages and respects `robots.txt` and refusals. **Commercial Bank and Pan Asia
  Bank currently turn programs away, and Seylan Bank does so on the servers of GitHub**, so their rates are old. The same is
  true for the averages of the Central Bank.

## Run it on your computer

The website works without a database. It then shows the rates in `web/data/sample.json`.

```bash
cd web
npm install
npm run dev        # http://localhost:3000
```

The scraper needs Python 3.13, and Chrome for the three banks that draw their rates with JavaScript.

```bash
cd scraper
pip install -r requirements-dev.txt
python main.py --dry-run hnb boc    # reads two banks and prints the rates
```

To store the rates you need a Postgres database, for example a free one from [Neon](https://neon.tech). Copy
`scraper/.env.example` to `scraper/.env`, fill in `DATABASE_URL`, then:

```bash
python init_db.py                   # creates the tables, only once
python main.py                      # reads all banks
```

With the same `DATABASE_URL` in `web/.env.local` the website shows your own data.

| Check | Command |
| --- | --- |
| Scraper | `ruff check .` and `pytest`, with `TEST_DATABASE_URL` also against a real database |
| Website | `npm run lint`, `npm run typecheck` and `npm test` |

### Add a bank

1. Add a row to `db/seed_banks.sql`.
2. Write `scraper/banks/<code>.py` with a function `scrape()` that returns `RateRecord`s, and add it to `banks/__init__.py`.
   `hnb.py` is a good example for JSON, `nationstrust.py` for HTML.
3. Save a small part of the page in `scraper/tests/pages/` and test your module with it.
4. Add the name and the logo to `web/lib/banks.ts`.

## Put it online

1. Import the repository in Vercel with the root directory `web`, and set `DATABASE_URL`.
2. Add `DATABASE_URL` as a secret for GitHub Actions. `scrape.yml` then runs every day at 05:30 in Sri Lanka.

GitHub switches off schedules in repositories without commits for 60 days. The last step of `scrape.yml` prevents that.

## Please note

This is a private project, not a bank and not financial advice. Rates can change at any time, and a program can misread a
page. Ask the bank before you decide. The logos belong to the banks.
