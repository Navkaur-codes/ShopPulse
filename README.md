# ShelfLekha

A phone-first web app for a mobile repair and accessories shop. The owner and the worker each log in on their own phone and share live data:
- stock with optional price codes;
- one Bill screen for stock, repair and on-spot items;
- pre-orders, udhar, the reorder list and customers;
- WhatsApp messages;
- owner-only analytics, with costs and profit kept private.

## Run

```bash
npm install
npm run dev        # http://localhost:5173 (mock data by default)
npm run test       # Vitest
npm run build      # type-check + production build
```

Copy `.env.example` to `.env` and fill it in. Never commit `.env`.

## Docs

- `CLAUDE.md`: the permanent rules.
- `docs/PLAN.md`: the full plan.
- `docs/claude-progressive.md`: the current stage.
- `docs/progress.md`: the build log.
