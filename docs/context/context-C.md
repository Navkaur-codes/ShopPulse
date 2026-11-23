# context-C.md: Session C, Customers & orders

**Branch:** `feat/customers` · **Folder:** `D:\client-project-2-C`
**Read first:** `CLAUDE.md`, `docs/claude-progressive.md`, this file, `docs/PLAN.md` (WhatsApp now: wa.me; Customer on every sale; Udhar; Screens → Worker Orders/Customers, Admin Customers)

## Mission
Everything about people and orders:
- pre-orders from advance to delivery;
- the reorder list sent to the supplier;
- udhar with part-payments and bargain edits;
- the owner's customer list with purchase history, lists and offers;
- every WhatsApp message (`wa.me`) and call button.

## Owned paths (only edit these)
`src/features/customers/**`, `src/features/orders/**`, `src/lib/whatsapp.ts`

## Never touch
Other `src/features/*`, `src/ports/**`, `src/contracts/**`, `src/components/**`, `src/app/**`, `supabase/**`, configs.
Need a change? Contract change request in `docs/progress.md`.

## Consumes (from Main)
- Ports: `customers.search`, `customers.create`, `customers.list(filters)` (owner), `customers.history(id)`, `lists.*`, `preorders.*`, `reorders.list`, `reorders.add`, `reorders.markSent`, `udhar.list`, `udhar.pay`, `udhar.edit(id, newAmount, reason)`, `messages.log`, `templates.list`, `templates.save` (owner), `settings.get`.
- Shared UI: `CustomerPicker`, `Sheet`, `ListRow`, `Pill`, `Segmented`, `Toast`, `EmptyState`.

## Produces
- Routes: `/w/orders` (pre-orders | reorder), `/w/customers` (+ udhar), `/o/customers`, `/o/customers/:id`, `/o/offers` (send queue), `/o/settings/templates`.
- `src/lib/whatsapp.ts`: `waLink(phone, text)` (91 prefix, URL-encoded), `fillTemplate(tpl, vars)`, `toVcf(customers)`, `copyNumbers(customers)`.

---

## Stage 1: Screens on sample data (mock mode)
**Tasks:**
1. **Pre-orders:**
   - create (customer required, advance, total, expected date);
   - cards move Advance → Bought → Ready → Delivered;
   - **Ready:** "Tell customer" opens WhatsApp with the editable template, plus a Call button;
   - **Delivered:** collect the balance (the sale is recorded by the port);
   - cancel with an optional refund.
2. **Reorder list:** add an item or free text + qty; "Send list on WhatsApp" to the supplier number in Settings; mark as sent. **Done/Delete is owner-only** (the button is shown only to the owner and calls `reorders.done` from Session D's screen; here just link to it).
3. **Udhar:**
   - list with balances; take a part-payment; send a reminder;
   - **Edit amount** (e.g. ₹5,000 → ₹4,900) with a reason (Bargain / Mistake / Other); history shows old → new, who, when;
   - an entry disappears from the list at ₹0.
4. **Customers (worker):** search and add only (name, number, "OK to send offers").
5. **Customers (owner):**
   - list with status pills and what they bought each day;
   - filters: today / week / item bought / udhar / offers OK;
   - select all → Add to list / **Send offer** / Export .vcf / Copy numbers.
6. **Offer send queue:** one customer per screen with the personalised text → Open WhatsApp → Next ("12 of 40"); skips customers without offers OK; logs each one.
7. **Message templates** (owner): order ready, udhar reminder, offer, reorder list; `{name} {item} {balance} {shop}`.

**Done when:**
- Every screen works at 375px in mock mode, light and dark.
- `waLink` tests cover the 91 prefix, spaces/dashes in numbers, and ₹ and emoji encoding.
- `.vcf` output imports into a phone with names and +91 numbers.
- The udhar flow ₹1,000 → pay ₹600 → pay ₹400 → removed passes.
- Editing ₹5,000 → ₹4,900 records the history.
- `npx vitest run src/features/customers src/features/orders` is green.

## Stage 2: Real database
- Switch to Supabase; apply the owner's feedback.
- **Done when:**
  - a worker can't load `/o/customers` (role guard + server denial);
  - an udhar edit appears in the owner's Activity;
  - a delivered pre-order shows in the ledger.

## Stage 3: Polish
Template preview, number validation messages, and a long-list speed check (2,000 customers).

## Tests
```
npx vitest run src/features/customers src/features/orders
npx tsc -b
```

## Traps to watch
T1 (worker never sees the full customer list or exports), T2, T5, T6, T9 (no automatic bulk sending; that's the optional Meta API later)

## Handoff checklist (end of each stage)
- [ ] Tests and type-check green; 📌 checkpoints committed and pushed.
- [ ] Entry appended to `docs/progress.md` in this branch.
- [ ] Notes for others → "Notes between sessions".
