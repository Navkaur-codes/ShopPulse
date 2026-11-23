# Mobile Shop Manager — Prototype

Stock finder + digital ledger for a mobile accessories & repair shop.
Runs entirely in the browser with demo data (saved in the browser's localStorage). No server, no account, no extra software.

## Run it

```bash
npm install     # first time only
npm run dev     # then open the URL it prints (http://localhost:5173)
```

To open it on a phone on the same Wi-Fi, use the "Network" URL that `npm run dev` prints.

## What's inside

| Page | What it does |
|---|---|
| Home | Today's sales & profit, 7-day chart, top sellers, low stock, pending pre-orders |
| Find Stock | Type a phone model → every glass/cover/charger/accessory that fits, qty, price and rack/box location. Out of stock → take a pre-order |
| Inventory | All items, quick +/− qty, restock from market, add/edit items |
| Pre-orders | Advance taken → bought from market → handed over (auto-adds sale to ledger), WhatsApp the customer |
| Ledger | Digital diary: sales, repairs, advances, expenses, stock purchases, grouped by day with totals |
| Reports | Sales/profit by day & month, category split, top items, margins, cash vs UPI, expenses, CSV export |
| Settings | Reset demo data, list of planned features |

Data access is isolated in `src/lib/db.ts`, so the final version can switch to a real database by changing only that file.
Demo data generator: `src/data/seed.ts`.
