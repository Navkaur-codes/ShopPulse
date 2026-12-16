# context-D.md: Session D, Stock-in & operations

**Branch:** `feat/stockin` · **Folder:** `D:\client-project-2-D`
**Read first:** `CLAUDE.md`, `docs/claude-progressive.md`, this file, `docs/PLAN.md` ("⭐ Approved by the client" + "Click-through → real build: security rules", Price codes are optional, Real data only, Security §3–§6).
**UI spec (read-only, not in git):** `D:\client-project-2\clickthrough\src\screens\owner\{OwnerStock,AddItemSheet,ImportSheet,Repair}.tsx`, `Categories` and `Shop` in `screens\owner\more\Settings.tsx`. Copy the layout and wording, not the data handling.

## Mission
Getting stock, repair codes and settings into the app, and keeping it safe and installable:
- items with optional price codes and categories (**no types**);
- low-stock limits, restock, reorder → Done;
- Excel import; repair codes;
- backups, keep-alive and PWA icons.

## Owned paths (only edit these)
`src/features/items/**`, `src/features/admin/**`, `.github/**`, `scripts/**`, `public/icons/**`

## Never touch
Other `src/features/*`, `src/ports/**`, `src/contracts/**`, `src/components/**`, `src/app/**`, `src/lib/**`, `supabase/**`, configs (`vite.config.ts` for the PWA plugin → ask Main).
Need a change? Contract change request in `docs/progress.md`.

## Produces (pages the shell already routes to)
- `OwnerStockPage` → `/o/stock`: Add item, Import Excel, Items | Reorder.
- `RepairPage` → `/o/repair`
- `CategoriesPage` → `/o/more/categories`
- `ShopPage` → `/o/more/shop`
- `.github/workflows/backup.yml` and `keepalive.yml`; `scripts/restore.md`; PWA icons.

## Consumes (from Main)
- **Ports (owner):**
  - `stock.createItem/updateItem/setLowAt/restock/importItems`;
  - `repairs.save/remove`; `categories.add/setHidden`;
  - `reorders.done/remove` (the list itself is the shared `ReorderList` with `onDone`);
  - `settings.get/save`;
  - read: `catalog.items/categories/repairs`.
- **Lib:** `codeTaken`, `parseImport` (preview validation; the server validates again).
- **Shared UI:** the ui kit, `StockBrowser`, `CostReveal` (ⓘ + PIN; never load costs yourself), `ReorderList`, `AddReorderSheet`, `CategoryFilter`, `SubPage`.

## Stage 1: Screens on sample data (mock mode)
1. **Owner Stock:**
   - `StockBrowser` with `CostReveal` + Restock under every row;
   - the item sheet shows fits, suggested price, codes, `CostReveal`, the low-alert limit (Save / Apply to category), Restock and Add to reorder.
2. **Add item:**
   - category chips (remembered for the next item), name, fits (model chips), location, suggested price, qty, low alert;
   - price setup **Simple** (cost + min) or **With codes** (code, quality label, suggested price, cost, min, optional qty);
   - codes must be unique across stock **and** repair codes.
3. **Restock** (quality, qty, optional new cost) and **Reorder → Done** (qty + optional cost → stock up; a free-text reorder → "Add as a new item") / Delete.
4. **Import Excel/CSV:**
   - template columns: name, category, fits, location, qty, price, cost, min, code (a blank code = simple item);
   - preview with row errors; "Import N good rows" goes through `stock.importItems`.
5. **Repair:** search, list (`CostReveal` per code, "Done N times this month"), add, edit, delete with Undo.
6. **Categories** (add, hide / show; a hidden one keeps its old sales) and **Shop settings** (name, supplier WhatsApp, default low-stock).

**Done when:**
- All screens work at 375px in mock mode, light and dark.
- A simple and a coded item can both be created; a clashing code is refused.
- A 20-row CSV previews and flags a bad row.
- `npx vitest run src/features/items src/features/admin` is green.

## Stage 2: Real database
- Switch to Supabase.
- **Add Undo** after **Restock** (user's decision): `stock.restock` now returns `{ purchaseId }` → toast with Undo → `stock.undoRestock(purchaseId)` (within 10 minutes; refused if that stock was already sold).
- **Repair edit:** `repairs.save` takes `cost: null` to keep the old cost, so editing a name no longer asks for the cost.
- **`.xlsx` import:** read the file with `readXlsx(new Uint8Array(await file.arrayBuffer()))` from `src/lib/xlsx.ts` (same rows as the CSV path, then `parseImport`). Accept `.xlsx` and `.csv`.
- **Done when:**
  - a worker can't open `/o/stock` (guard + server denial);
  - Reorder Done with qty 10 → stock 10 on both phones;
  - a new category shows in the worker's chips.

## Stage 3: Go-live tasks
- `backup.yml`: `pg_dump` → `age` encrypt with `BACKUP_AGE_RECIPIENT` → private storage, kept 30 days.
- `keepalive.yml`: daily ping.
- `scripts/restore.md` + one tested restore into the test project.
- PWA icons (Main adds `vite-plugin-pwa`, caching app files only).
- Import the owner's real Excel into **production** when the user says so.

## Tests
```
npx vitest run src/features/items src/features/admin
npx tsc -b
```

## Traps to watch
- **T1:** cost masked until ⓘ.
- **T2:** import only through the checked function.
- **T3:** backup secrets only in GitHub secrets.
- **T5**, **T6**.
- **T7:** real stock goes only into production, at Stage 3.

## Handoff checklist (end of each stage)
- [ ] Tests and type-check green; 📌 checkpoints committed and pushed.
- [ ] Entry appended to `docs/progress.md`.
- [ ] Notes for others → "Notes between sessions".
