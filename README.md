# Karobar Retail

A till for a general store. It runs on one computer in the shop and keeps working when the internet is down.

![The selling screen: items on the left, the bill on the right](docs/sell.png)

- **Fast**: scan or type, Enter, F9, done. No mouse needed.
- **Safe with money**: pressing the button twice, or losing the network halfway, still charges once
- **Honest drawer**: opening float, cash in and out, and a count at closing
- **Refunds**: whole or part, managers only
- **Stock**: goods by piece or by weight, deliveries, counts, low-stock warnings
- **Reports**: sales, profit, tax, best sellers
- **English and Urdu**, on a computer, tablet or phone

| Urdu on a phone | Receipt |
|---|---|
| <img src="docs/urdu.png" width="280" alt="The selling screen in Urdu on a phone"> | <img src="docs/receipt.png" width="480" alt="A finished sale with change due and a receipt"> |

> **Early version (0.1).** Try it alongside your current till before you rely on it. Not here yet: several branches, credit customers (khata), cloud backup, direct thermal printing (receipts print through the browser), and importing items from a spreadsheet. The Urdu needs a native reader's review.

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

**Back up every day**, to a USB stick or another computer:

```sh
docker compose exec -T db pg_dump -U karobar -Fc karobar > karobar.dump
```

## Who can do what

| | Cashier | Manager | Owner |
|---|:-:|:-:|:-:|
| Sell, use a cash drawer, see own sales | ✓ | ✓ | ✓ |
| Discount up to 10% | ✓ | ✓ | ✓ |
| Larger discounts, refunds, all sales | | ✓ | ✓ |
| Items, cost prices, stock, reports, activity, closing someone else's drawer | | ✓ | ✓ |
| Staff and settings | | | ✓ |

## Work on it

Needs Node 24. Tests run in a real browser against a real PostgreSQL that is downloaded for you.

```sh
npm install
npx playwright install chromium
npm run build && npm test
```

To run it by hand, set `DATABASE_URL` to a PostgreSQL 18 database, then `npm run dev:server` and `npm run dev`.

Sign-in, sales, stock and reports live in [karobar-core](https://github.com/ab069/karobar-core). This repository is the selling and items screens on top. Security: see [SECURITY.md](SECURITY.md).

## Licence

[AGPL-3.0](LICENSE). You may use, change and sell it. If you let people use a changed version, including over a network, you must offer them its source.
