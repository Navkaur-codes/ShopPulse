# context-D.md: Session D, Stock-in & operations

**Branch:** `feat/stockin` · **Folder:** `D:\client-project-2-D`
**Read first:** `CLAUDE.md`, `docs/claude-progressive.md`, this file, `docs/PLAN.md` (Price codes are optional; Categories, types and filters; Real data only; Security §2–§6)

## Mission
Everything that brings stock and staff into the app and keeps it safe:
- items with optional price codes; categories and types;
- low-stock limits; restock and reorder → Done;
- Excel import of the shop's real stock;
- worker accounts;
- encrypted backups + keep-alive;
- the installable app (icons, manifest).
Owner-only screens.

## Owned paths (only edit these)
`src/features/items/**`, `src/features/admin/**`, `.github/**`, `scripts/**`, `public/icons/**`

## Never touch
Other `src/features/*`, `src/ports/**`, `src/contracts/**`, `src/components/**`, `src/app/**`, `supabase/**`, configs (`vite.config.ts` for the PWA plugin → request it from Main).
Need a change? Contract change request in `docs/progress.md`.

## Consumes (from Main)
- Ports: `items.*` (owner create/update), `priceCodes.*`, `costs.set` (owner, private), `categories.*`, `stock.restock`, `reorders.list`, `reorders.done(id, qty, cost)`, `reorders.delete`, `import.items(rows)`, `workers.create`, `workers.resetPassword`, `workers.disable`, `settings.*`.
- Shared UI: `CategoryFilter`, `Sheet`, `ListRow`, `Money` (masked + ⓘ), `Segmented`, `Toast`, `EmptyState`.

## Produces
- Owner routes: `/o/items`, `/o/items/:id`, `/o/items/new`, `/o/import`, `/o/reorders`, `/o/settings/categories`, `/o/settings/workers`, `/o/settings/shop`.
- `.github/workflows/backup.yml` (nightly, encrypted with `age`) and `keepalive.yml` (daily ping).
- `scripts/restore.md`: the restore steps.
- PWA icons.

---

## Stage 1: Screens on sample data (mock mode)
**Tasks:**
1. **Items list:** `CategoryFilter` (category → type), search, In stock / Low / Out, location; masked cost with ⓘ.
2. **Add/Edit item:**
   - category → type ("+ New type"), fits which phones (models / port / all), location, qty, **low-stock limit** (default from Settings, plus "apply to whole category");
   - **Price setup:** *Simple* (one cost + min price) **or** *With codes* (add codes: `OA` + quality label + cost + min price + optional qty);
   - the category and type are remembered for the next item.
3. **Restock:** qty + purchase cost → stock up, purchase logged.
4. **Reorder (owner):** list from Session C's reorders; **Done** (qty bought + cost → stock up) or **Delete**.
5. **Excel/CSV import:**
   - downloadable template: name, category, type, fits, qty, location, cost, min price, optional code columns;
   - preview with row-level errors; nothing saved until "Import N items".
6. **Categories settings:** add, rename, reorder, hide categories and types; move items between types. Starter list prefilled.
7. **Workers settings:** create a worker (name + password), reset password, disable instantly. Adding a worker requires an email code.
8. **Shop settings:** shop name, supplier WhatsApp number, default low-stock limit.

**Done when:**
- All screens work at 375px in mock mode, light and dark.
- A simple item and a coded item can both be created; switching an item between them works.
- Tapping Cables lists every cable type.
- Importing a 20-row sample CSV shows a correct preview and flags a bad row.
- `npx vitest run src/features/items src/features/admin` is green.

## Stage 2: Real database
- Switch to Supabase; apply the owner's feedback.
- **Done when:**
  - a worker account can't open `/o/items` (guard + server denial);
  - reorder Done with qty 10 → stock 10 on both phones;
  - creating a type shows it in the worker's filters;
  - a disabled worker is denied on their next request.

## Stage 3: Go-live tasks
- `backup.yml`: `pg_dump` → `age` encrypt with `BACKUP_AGE_RECIPIENT` → upload as a private artifact or commit to the private backup repo; keep 30 days.
- `keepalive.yml`: daily ping.
- `scripts/restore.md` + one tested restore into the test project.
- PWA icons and manifest (ask Main to add `vite-plugin-pwa`, caching **app files only**).
- Import the owner's real Excel into **production**.

**Done when:**
- The manual backup run produces an encrypted file, and decrypt + restore into the test project matches.
- The app installs from the phone browser and opens full screen.

## Tests
```
npx vitest run src/features/items src/features/admin
npx tsc -b
```

## Traps to watch
T1 (costs masked until ⓘ), T2 (import goes through a checked function, never raw inserts), T3 (backup secrets only in GitHub secrets), T5 (PWA caches no data), T6, T7 (real stock only into production at Stage 3)

## Handoff checklist (end of each stage)
- [ ] Tests and type-check green; 📌 checkpoints committed and pushed.
- [ ] Entry appended to `docs/progress.md` in this branch.
- [ ] Notes for others → "Notes between sessions".
