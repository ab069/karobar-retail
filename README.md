# Karobar Retail

A till for a general store. It runs on one computer in the shop and keeps working when the internet is down.

![The selling screen: items on the left, the bill on the right](docs/sell.png)

- **Fast**: scan or type, Enter, F9, done. No mouse needed.
- **Safe with money**: pressing the button twice, or losing the network halfway, still charges once
- **Honest drawer**: opening float, cash in and out, and a count at closing
- **Refunds**: whole or part, managers only
- **Khata**: sell on account up to a limit, take payments and advances, see the full statement
- **Stock**: goods by piece or by weight, deliveries, counts, low-stock warnings, import from a spreadsheet
- **Branches**: separate stock, staff and drawers, with transfers between them
- **Thermal printing** on a network receipt printer, Urdu included, or through the browser
- **Backups** every hour, by themselves
- **Reports**: sales, profit, tax, best sellers
- **English and Urdu**, on a computer, tablet or phone

| Urdu on a phone | A customer's account |
|---|---|
| <img src="docs/urdu.png" width="280" alt="The selling screen in Urdu on a phone"> | <img src="docs/khata.png" width="480" alt="A customer who has paid Rs 160 ahead, with the sale and the payment behind it"> |

> **Early version (0.2).** Try it alongside your current till before you rely on it. Direct printing has been tested against a simulated printer only, and every branch needs a connection to the one server. The Urdu needs a native reader's review.

## Install

You need [Docker](https://docs.docker.com/get-docker/).

```sh
git clone https://github.com/ab069/karobar-retail.git
cd karobar-retail
cp .env.example .env        # then set DB_PASSWORD in it
docker compose up -d --build
docker compose exec app node src/create-owner.ts
```

Open <http://localhost:3000> and sign in with the staff code and PIN you just chose.

**Tablets and other computers** on the shop's network need the two settings explained in `.env`. Keep customers on a separate Wi-Fi.

**To update**, run `git pull` and then `docker compose up -d --build`. Your data stays.

**Backups** are made every hour the computer is on, one file for each day, into the `backups` folder. They are kept for 30 days. Set `BACKUP_DIR` in `.env` to a folder that Google Drive or OneDrive syncs, so a fire or a theft doesn't take them too. The number at the end of a file's name belongs to one installation. To bring a backup into a new, empty installation, use the name of your file here:

```sh
docker compose stop app backup
docker compose exec -T db dropdb -U karobar karobar
docker compose exec -T db createdb -U karobar karobar
docker compose exec -T db pg_restore -U karobar -d karobar --single-transaction < backups/karobar-2026-12-31-123456.dump
docker compose start app backup
```

## Who can do what

| | Cashier | Manager | Owner |
|---|:-:|:-:|:-:|
| Sell, use a cash drawer, see own sales, take customers' payments | ✓ | ✓ | ✓ |
| Discount up to 10% | ✓ | ✓ | ✓ |
| Larger discounts, refunds, all sales, credit limits, correcting an account | | ✓ | ✓ |
| Items, cost prices, stock, reports, activity, closing someone else's drawer | | ✓ | ✓ |
| Staff, branches and settings | | | ✓ |

## Work on it

Needs Node 24. Tests run in a real browser against a real PostgreSQL that is downloaded for you.

```sh
npm install
npx playwright install chromium
npm run build && npm test
```

To run it by hand, set `DATABASE_URL` to a PostgreSQL 18 database, then `npm run dev:server` and `npm run dev`.

The screens and rules live in [karobar-core](https://github.com/ab069/karobar-core), shared with the other Karobar apps. This repository puts them together as a shop, with its installation, backups and browser tests. Security: see [SECURITY.md](SECURITY.md).

## Licence

[AGPL-3.0](LICENSE). You may use, change and sell it. If you let people use a changed version, including over a network, you must offer them its source.
