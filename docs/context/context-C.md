# context-C.md: Session C, Customers & orders

**Branch:** `feat/customers` · **Folder:** `D:\client-project-2-C`
**Read first:** `CLAUDE.md`, `docs/claude-progressive.md`, this file, `docs/PLAN.md` ("⭐ Approved by the client" + "Click-through → real build: security rules", WhatsApp now: wa.me).
**UI spec (read-only, not in git):** `D:\client-project-2\clickthrough\src\screens\worker\{Orders,Customers}.tsx`, `screens\owner\OwnerCustomers.tsx`, `Templates` in `screens\owner\more\Settings.tsx`, `components\{preorders,udhar,messages}.tsx`. Copy the layout and wording, not the data handling.

## Mission
People and orders:
- pre-orders from advance to delivery;
- udhar with payments and bargain edits;
- the owner's customer list with history, lists and offers;
- every `wa.me` message and call button.

## Owned paths (only edit these)
`src/features/customers/**`, `src/features/orders/**`, `src/lib/whatsapp.ts`

## Never touch
Other `src/features/*`, `src/ports/**`, `src/contracts/**`, `src/components/**`, `src/app/**`, other `src/lib/**`, `supabase/**`, configs.
Need a change? Contract change request in `docs/progress.md`.

## Produces (pages the shell already routes to)
- `OrdersPage` → `/w/orders`: segmented Pre-orders | Reorder; Reorder uses the shared `ReorderList`.
- `WorkerCustomersPage` → `/w/customers`: All | Udhar.
- `OwnerCustomersPage` → `/o/customers`
- `TemplatesPage` → `/o/more/templates`
- `src/lib/whatsapp.ts`: `waLink(phone, text)` (validates a 10-digit 6–9 number, 91 prefix, URL-encoded), `telLink(phone)`, `fillTemplate(tpl, vars)`, `toVcf(customers)`.

## Consumes (from Main)
- **Ports:**
  - `preorders.list/markBought/deliver/editPrice/remove/restore` (`create` is used by the shared `NewPreorderSheet`);
  - `udhar.list/pay/editAmount`;
  - `customers.search` (worker) and `customers.list/history` (owner); `lists.list/addTo` (owner);
  - `templates.list/save`, `messages.log`, `settings.get`.
- **Shared UI:** the ui kit, `CustomerPicker`, `NewCustomerSheet`, `NewPreorderSheet`, `PriceEditSheet`, `ReorderList`, `SaleLineRow`, `Money`.

## Stage 1: Screens on sample data (mock mode)
1. **Pre-orders:**
   - stages **Advance → Bought → Delivered** (no Ready step);
   - Mark bought asks for the **cost price**;
   - after Bought: Tell customer (WhatsApp with an editable message), Call, Delivered;
   - Delivered asks for a **final price** (a last bargain, never below the advance), then Cash / UPI / Udhar;
   - **Bargain** on any open pre-order (Bargain / Mistake / Other);
   - small **×** deletes it with a 5-second Undo;
   - Delivered (n) list folded at the bottom.
2. **Udhar:**
   - total card; each card has Take payment (Full chip, Cash / UPI), Remind (WhatsApp) and Edit amount (`PriceEditSheet`);
   - tapping a card shows its history;
   - an entry leaves the list at ₹0.
3. **Worker Customers:** All (search + add) | Udhar (n).
4. **Owner Customers:**
   - search; filters All / Today / This week / Bought item (by category) / Udhar / Offers OK;
   - Select all → Send offer (queue, one per screen, skips people without offers OK) / Add to list / Export .vcf / Copy numbers;
   - customer sheet: Call, WhatsApp, udhar cards, pre-orders, "Bought, by day".
5. **Message templates:** order ready, udhar reminder, offer, reorder list; placeholders `{name} {item} {balance} {shop} {items}`.

**Done when:**
- Every screen works at 375px in mock mode, light and dark.
- `waLink` tests cover the 91 prefix, spaces and dashes, an invalid number, and ₹ and emoji encoding.
- Udhar ₹1,000 → pay ₹600 → pay ₹400 → gone.
- An edit from ₹5,000 to ₹4,900 shows in its history.
- Deliver at a final price below the total records a pre-order sale at that price.
- `npx vitest run src/features/customers src/features/orders` is green.

## Stage 2: Real database
- Switch to Supabase.
- **Add Undo** (user's decision): the toast after **Mark bought** → `preorders.undoBought`, after **Delivered** → `preorders.undoDeliver`, after **Take payment** → `udhar.undoPayment(paymentId)` (`udhar.pay` now returns `{ paymentId }`). Server rule: the same worker within 10 minutes, or the owner; show its refusal with `errorText`.
- **Done when:**
  - a worker can't load the owner customer list (guard + server denial);
  - an udhar edit appears in Activity;
  - a delivered pre-order shows in the Ledger and Analytics as Pre-order.

## Stage 3: Polish
Template preview, number validation messages, speed with 2,000 customers.

## Tests
```
npx vitest run src/features/customers src/features/orders
npx tsc -b
```

## Traps to watch
- **T1:** the worker never gets the full list, history or exports.
- **T2**, **T5**, **T6**.
- **T9:** no automatic bulk sending.

## Handoff checklist (end of each stage)
- [ ] Tests and type-check green; 📌 checkpoints committed and pushed.
- [ ] Entry appended to `docs/progress.md`.
- [ ] Notes for others → "Notes between sessions".
