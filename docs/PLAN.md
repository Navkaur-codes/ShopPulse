# ShelfLekha: Owner + Worker App

## ⭐ Approved by the client in the click-through (23 Nov 2026): overrides anything below
The click-through in `clickthrough/` is **finalised by the client** and is the **visual and behaviour spec** for the real build. Copy its screens, flows and wording. Where this plan disagrees, the click-through and this list win.
- **Owner tabs:** Analytics · Stock · Repair · Customers · More. **No Today tab**; the owner opens on Analytics.
- **Worker tabs:** Stock · **Bill** · Orders · Customers · My Day.
- **Categories only, no types.** Remove `parent_id`/types from the data model, filters, Add item, Import and Analytics.
- **Analytics:** no "By worker" section. Sales and profit split by **Stock / Repair / On-spot / Pre-order**, plus **Repairs by code** (count, sales, profit) for any day, month or year.
- **Repair (new, owner-only tab):**
  - repair codes (`F1`, `B1`…) with name + cost. The cost is hidden behind ⓘ + PIN, and workers see only code + name.
  - Not stock; no minimum price.
  - A code must be unique across stock quality codes and repair codes.
- **Bill (one place to bill a customer):**
  - one code box takes a stock quality code (`OA`) or a repair code (`F1`, which asks for the charge);
  - add buttons: **Stock**, **Repair**, **On-spot** (an item in neither stock nor repairs: name + CP + SP typed by the worker);
  - one bill can mix all three; stock drops only for stock lines.
- **Pre-orders:**
  - Advance → **Mark bought (asks for cost price)** → Delivered. **No Ready step.** Tell customer, Call and Bargain appear after Bought.
  - **Delivered:** final-price box (a last bargain, never below the advance) → records a **Pre-order sale** (counts in Analytics, My Day and the worker profile). The Ledger shows the advance on its day and only the balance on delivery day.
  - **Bargain** on any pre-order (reason Bargain / Mistake / Other, logged).
  - Small **×** deletes a pre-order with a 5-second Undo; a delivered one's sale stays.
- **Expenses:** workers can add expenses from My Day; the Ledger shows who added each one.
- **Ledger:** each bill is labelled Sale / Repair / On-spot / Pre-order / Bill (mixed).
- **Offline:** online-first for v2. Offline + sync (PowerSync) is a possible later stage and needs the T5 rule changed; not in scope now.

### Data model changes from the list above
- `categories`: name, sort, hidden (no `parent_id`). `items`: no `type_id`.
- `repair_codes`: code (unique across `price_codes` too), name. `private.repair_code_costs`: code → cost (**owner only**).
- `sale_lines.kind`: `stock | repair | spot | preorder`.
  - `spot` lines store name + CP + SP;
  - `repair` lines store the code + charge;
  - the cost goes to `private.sale_line_costs` for every kind.
- `sales.advance` (part already paid for a pre-order).
- `preorders`: status `advance | bought | delivered`, `deleted_at` (soft delete); the cost entered at Mark bought goes to `private.preorder_costs`; price edits in `price_edits`.
- `expenses.added_by` (worker or owner).
- `price_codes.price`: a suggested selling price per quality (visible to all), so the Bill screen never derives a default price from the private minimum price.

### Click-through → real build: security rules (binding)
The click-through keeps everything in one browser object, so it takes shortcuts that are **not allowed** in the real app. Same screens and wording, but:

| Click-through shortcut | Real build |
|---|---|
| Every item carries `cost`/`min`, every repair code carries `cost`, all loaded on every screen | Costs live only in `private.*`. Public rows (`items`, `price_codes`, `repair_codes`) have no cost columns. The owner sees a cost only through `reveal_cost` after the PIN. |
| Bill sends `cost`/`min` per line; coded items get a default price of `min × 1.15` | The phone sends only kind, item/code, qty and price sold at (plus name + CP for on-spot). `record_bill` looks up cost and min on the server and writes them to `private.sale_line_costs`. The default price is `price_codes.price` or `items.price`. |
| Cost PIN compared in the browser (`settings.pin`) | `reveal_cost(target, pin)` checks a bcrypt hash on the server: 5 wrong tries lock it for 5 min, and every attempt is audited. The PIN never reaches the browser. Changing it needs the old PIN; "Forgot" needs the login password **and** an email code. |
| Login by typing any name; owner code `K7P-4QX-9MZ` hard-coded | Supabase Auth with a password. Owner: `send-code` emails the code, `verify_login_code` checks it in SQL (hashed 9-character code, 10 min, single use, 5 tries, 5 codes/hour), and the device is recorded in `private.verified_devices`. Every owner-only function checks for a verified session. |
| Undo restores the previous browser state | Undo calls a checked function (`void_bill` by the same worker within 10 minutes, `restore_preorder`, …), which is logged. The phone never rewrites stock or totals. |
| Stock qty, udhar, pre-order status, prices edited directly in state | Only through checked functions: `record_bill`, `restock`, `reorder_done`, `pay_udhar`, `edit_price` (new < current and ≥ already paid, reason required), `preorder_bought`, `preorder_deliver` (advance ≤ final ≤ total), `delete_preorder` (soft). The server sets user and time and rejects qty ≤ 0, price < 0, stock < 0. |
| Activity log written by the screen | Written by database triggers and functions into `private.audit_log` (insert-only). The owner reads it through `audit_list`. |
| Worker Customers tab loads every customer | The worker gets only `search_customers(q)` (name and phone, at most 30 rows, plus udhar balance). The full list, purchase history, lists, offers and `.vcf`/copy exports are owner-only, behind a verified session. |
| Worker profile, analytics, ledger and profit computed in the browser from all sales | Owner-only functions return them (verified session). The worker can read only their own bills (`my_day`), with no cost, min or profit. |
| Add worker / reset password / disable / log out a device by editing a list | Edge Function `manage-worker` (owner, verified session, plus an email code for "add worker"), using the service key server-side only. Disabling bans the user and ends their sessions at once. |
| Codes unique only by checking the in-memory list | A unique constraint across `price_codes` and `repair_codes`, enforced in the database. |
| CSV export writes raw cell text; Excel import trusts the sample | CSV cells starting with `= + - @` are neutralised (`src/lib/csv.ts`). Import is validated in the browser for the preview **and** again in `import_items` on the server. |
| `wa.me` / `tel:` built from any string | Phone numbers are checked as 10 digits starting 6–9 before a link is built. Text is URL-encoded. |
| Session in `sessionStorage`, data in `localStorage` | Only the Supabase session is stored. No shop data, costs or tokens in storage or the service worker (T5). Dark mode may use `localStorage`. |
| Demo-only UI: role switch button, "sample data" pill, demo code box, "Reset sample data", demo PIN hint | Removed. |

## Testing and health (how we prove it works)
| Layer | Tool (free) | What it proves | When it runs |
|---|---|---|---|
| Business logic | Vitest | Totals, profit by kind, udhar balance, bargain limits, code lookup, ₹ formatting | Every checkpoint |
| Database security | SQL test script (pgTAP-style `supabase/tests/*.sql`) against the **test** project | Worker and logged-out users are denied every private table and owner function; checked functions reject bad input | Every database change + each CHECKPOINT |
| Screens | Vitest + Testing Library | Each feature screen renders, its main action works in mock mode | Every checkpoint |
| Full flows | Playwright (phone viewport) against the test project | Bill (stock + repair + on-spot) → stock −1 → owner Analytics; pre-order full flow; udhar edit; ⓘ PIN; Excel import | CHECKPOINT 2 and before go-live |
| Security | Checklist in Verification + securityheaders.com + Supabase Security Advisor + `npm audit` | No leaks, strict headers, no known-vulnerable packages | CHECKPOINT 2 + go-live + monthly |
| Health after go-live | GitHub Actions: daily keep-alive ping, nightly encrypted backup, monthly test restore; owner's More → Activity | The app stays up, data is backed up, problems are visible | Automatic |

A stage can only pass its checkpoint with all its tests green. A bug found later gets a test first, then the fix.

## Context
The owner reviewed prototype v1 (`D:\client-project-2`: React + Vite + Tailwind, data in localStorage) and asked for:
- **Two logins with passwords: Admin (owner) and Worker.** Each uses it on their **own phone**, so data must be shared online.
- **Cost price, purchase price and profit are private to the admin.** The worker only sees stock, customers, orders, the reorder list, and records what price they sold at.
- **Price codes:** for one item (e.g. a folder) there are several qualities with different costs. The owner gives each a code (`OA` = cost ₹500, `OB` = ₹510…). The worker types the code + the price they actually sold at (after bargaining). The app works out the profit privately for the admin.
- A sale from stock **automatically** reduces stock and goes into the ledger.
- **Reorder list:** out-of-stock items → reorder list → sent on WhatsApp → enter the quantity bought → Done (adds to inventory) or delete.
- **Customers:** saved with what they bought each day and their status (normal / pre-order / udhar). The admin can select a day's customers together and add them to the WhatsApp broadcast/offers group.
- **"Order ready" message or call** to the customer, with a custom message.
- **Udhar (credit) list**, kept by the worker; an entry drops off when the whole udhar is paid.
- **Admin sees each worker's profile:** what they sold, at what price, and the profit on it; plus the shop's daily and monthly sales and net profit, and what went out of stock.
- **UI:** simple and minimal: no logos, brand badges, gradients or decorative art. Big, clear buttons and plain lists.

## Tech (all free)
| Part | Choice |
|---|---|
| App | React 18 + Vite + TypeScript + Tailwind, UI ported from the approved click-through |
| Online data + login | **Supabase free tier**: Postgres, Auth (password login), Realtime (owner sees worker sales live) |
| Privacy & security | **Row Level Security** + a private schema for costs, an owner 2-step login with a code emailed to his Gmail, checked write functions, an audit log, strict security headers and encrypted backups (see Security). |
| Email codes | Supabase Edge Function `send-code` (plus `manage-worker` for worker accounts; codes are checked in SQL) sending through **Gmail SMTP** from a **dedicated sending Gmail** (2-Step on, App Password stored only in Supabase secrets, port 465 SSL). Fallback: Resend (only the mail-sending file changes). CORS limited to the app's domain. |
| On the phone | **Installable web app (PWA)** via `vite-plugin-pwa`: "Add to Home screen" gives an app icon and full screen, no Play Store |
| Hosting | **Cloudflare Pages** (free: unlimited bandwidth, 500 builds/month, no pausing; commercial use per Cloudflare terms; check once before go-live). Chosen over Netlify (credit cap pauses the site) and Vercel (free Hobby plan is non-commercial only). |
| WhatsApp | **`wa.me` links (free)**: the app opens WhatsApp with the customer's chat and the message already typed; the user taps Send. Meta Cloud API is an **optional later upgrade**. |

### Database choice: Supabase (Postgres)
- **Capacity:** the free tier holds 500 MB. About 150 bills a day ≈ 55k sales a year ≈ a few tens of MB a year, so years of data fit.
- **Pausing risk:** free projects pause after 7 days with no activity (the data is kept and can be restored). Mitigations: daily shop use + a free daily keep-alive ping (GitHub Action). **When the owner starts paying → Supabase Pro (~$25/mo):** never pauses, daily backups.
- **Loss risk:** a **nightly backup** via a free GitHub Action (`pg_dump` → private repo/storage), so at most one day can be lost. Plus a CSV export button in admin Settings.
- Why not others: Firebase doesn't pause, but it's weak for ledger/monthly reports. Neon is Postgres but has no built-in auth, realtime or per-role privacy rules, so it's more to build.

### WhatsApp now: `wa.me` links (free)
**How it works:** a button builds `https://wa.me/91XXXXXXXXXX?text=<message>` → WhatsApp opens (app on the phone, WhatsApp Web on a computer) on that customer's chat with the text filled in → the user taps **Send**. It's sent from whatever WhatsApp number is on that phone (owner's or worker's, personal or WhatsApp Business app).

**Where it's used:**
- **Order ready** (pre-order): editable template, e.g. "Hi {name}, your {item} is ready at {shop}. Balance ₹{balance}." + a **Call** button (`tel:`).
- **Udhar reminder:** "Hi {name}, your pending amount is ₹{balance}…"
- **Reorder list → supplier:** the whole list as one message to the supplier number from Settings.
- **Offers to customers ("broadcast"):** the owner filters customers (today / this week / bought item / status) → selects → **Send offer** opens a **send queue**: one screen per customer with the personalised message → tap **Open WhatsApp** → Send → come back → **Next** (shows "12 of 40", marks each as done).
- **Add to WhatsApp broadcast list (optional):** export the selected customers as a **contacts file (.vcf)** or copy the numbers → the owner saves them in the phone contacts → adds them to a WhatsApp Business **broadcast list** and sends one message to all from inside WhatsApp.

**Limits of `wa.me` (tell the owner):**
- **One tap per customer.** No automatic or bulk sending, and nothing is sent in the background. 40 offers = 40 taps (the queue makes it quick, about 5 seconds each).
- **Can't add people to a WhatsApp group or broadcast list automatically.** That's done by hand inside WhatsApp (helped by the contacts export).
- **WhatsApp's own broadcast list:** up to **256 contacts per list**, and a customer **only receives it if they've saved the shop's number** in their phone.
- **Spam risk:** sending lots of identical messages to people who don't know or haven't saved the number can get the number **reported, restricted or banned** by WhatsApp. Keep offers to customers who agreed ("OK to send offers" tick), include their name, don't send too many per day, and space them out.
- **Text only:** a `wa.me` link can pre-fill text (and links) but **not images or PDFs**. For a poster offer, attach it by hand in WhatsApp.
- **No delivery tracking:** the app can only record "opened to send", not whether it was actually sent, delivered or read.
- WhatsApp must be installed on that phone (or WhatsApp Web logged in on the computer); numbers are stored with country code 91.
- Completely **free**, with no Meta account or approval needed.

### Optional later: Meta WhatsApp Cloud API
Adds automatic and bulk sending (no taps), delivery status, QR "send HI to join" opt-in, STOP opt-out, and an Inbox. Needs Meta Business verification, a dedicated number, approved templates, **per-message charges**, and Supabase Edge Functions to keep the token secret. The app keeps the same buttons, so switching later only changes `src/lib/whatsapp.ts`.

**What you (the developer) must do yourself:** create the Supabase project, the Cloudflare account and the GitHub repo for backups, then put the keys into `.env`. I'll give exact steps; I can't create accounts.

## Data model (Supabase tables)
**Public schema:** RLS on every table, default deny. "All" means any signed-in, active user. All writes go through checked functions.
- `profiles`: user id, name, username, role `owner | worker`, active. *Read: own row; owner reads all.*
- `categories`: name, sort, hidden. A starter list (Glass, Covers, Cables, Chargers, Audio, Memory, Power banks, Repair parts) the owner edits. *Read: all.*
- `phone_models`: name. A pre-filled list for the "fits" picker. *Read: all.*
- `items`: name, category_id, fits (text[]), location, qty, low_at, price (suggested), uses_codes. *Read: all. **No cost columns.***
- `price_codes`: code, item_id, quality label, price (suggested), qty (optional). *Read: all.*
- `repair_codes`: code, name. *Read: all.* A code is unique across `price_codes` **and** `repair_codes` (one shared `codes` registry).
- `customers`: name, phone (unique, 10 digits), offers_ok, created_by. *Workers reach them only through `search_customers`; the owner (verified) reads all.*
- `sales`: ts, worker_id, customer_id?, pay `cash | upi | udhar`, advance, voided_at. `sale_lines`: sale_id, kind `stock | repair | spot | preorder`, item_id?, code?, name, qty, price. *Owner (verified) reads all; a worker reads only their own, through `my_day`.*
- `preorders`: customer, item, model, total, advance, status `advance | bought | delivered`, due, created_by, bought_by + bought_at (for Undo), sale_id (set on delivery), deleted_at. *Read: all.*
- `price_edits`: target `udhar | preorder`, target_id, old, new, reason, by, ts.
- `udhar`: customer, amount, original, sale_id?, note, created_by. `udhar_payments`: udhar_id, amount, method `cash | upi`, by, ts. Balance = amount − payments. An entry leaves the list at 0 and stays in history.
- `reorders`: item_id or text, qty, added_by, status `pending | done | deleted`.
- `expenses`: label, amount, added_by (worker or owner), ts. *A worker reads only their own.*
- `customer_lists` + `customer_list_members`, `messages` (customer, kind, opened_at, sent_by). *Owner only.*
- `message_templates`: key, name, body with `{name} {item} {balance} {shop} {items}`. *Read: all; write: owner.*
- `settings` (one row): shop_name, supplier_phone, default_low_at, pin_seconds. *Read: all; write: owner.*

**Private schema** (not exposed to the web API; reached only through checked `security definer` functions):
- `private.item_costs` (item → cost, min), `private.price_code_costs` (code → cost, min), `private.repair_code_costs` (code → cost);
- `private.sale_line_costs` (line → cost, min, copied at billing time so profit is fixed), `private.preorder_costs` (pre-order → cost);
- `private.purchases` (restock / reorder done: item, code, qty, cost, old_cost and undone_at for Undo);
- `private.cost_pin` (bcrypt hash, failed tries, locked until), `private.login_codes` (user, code hash, purpose, expires, tries, used), `private.verified_devices` (user, session id, device, verified at, last seen);
- `private.audit_log`: insert-only; nobody can update or delete.

**Checked functions:**
- Anyone: `record_bill`, `void_bill` (own, within 10 min), `undo_preorder_bought`, `undo_preorder_deliver`, `undo_udhar_payment` (own, within 10 min; the owner any time), `search_customers`, `add_customer`, `add_preorder`, `preorder_bought`, `preorder_deliver`, `edit_price`, `delete_preorder` / `restore_preorder`, `pay_udhar`, `add_reorder`, `add_expense`, `my_day`.
- Owner (verified session): `reveal_cost`, `set_cost_pin` / `change_cost_pin` / `reset_cost_pin`, `save_item`, `save_repair_code`, `restock` + `undo_restock` (within 10 min), `reorder_done`, `import_items`, `set_low_at`, `analytics_lines`, `ledger`, `worker_profile`, `customer_history`, `audit_list`, settings / templates / categories writes.

## Screens
The approved click-through (`D:\client-project-2\clickthrough`, kept out of git) is the spec for every screen's layout, flow and wording.

### Login
Name + password (Supabase Auth; usernames mapped to internal emails). The owner then enters the email code on a new device. There is no sign-up; the owner creates workers.

### Worker (bottom tabs: Stock · Bill · Orders · Customers · My Day)
1. **Stock:**
   - search by phone model or item; category chips; All / In stock / Low / Out;
   - qty and location shown; no cost;
   - an out-of-stock item → **Add to reorder** or **Pre-order**.
2. **Bill:**
   - one code box: a stock quality code (`OA`) or a repair code (`F1`, which asks for the charge);
   - **Stock / Repair / On-spot** buttons; one bill can mix all three;
   - qty and price sold at per line; customer (required for udhar); Cash / UPI / Udhar;
   - Save → stock drops for stock lines only → toast with Undo.
3. **Orders:**
   - **Pre-orders:** Advance → Mark bought (asks for cost) → Delivered (final price, never below the advance);
   - Tell customer (WhatsApp), Call and Bargain;
   - × deletes with Undo.
   - **Reorder:** add items, Send on WhatsApp. Done is owner-only.
4. **Customers:** All (search, add) | Udhar (take payment, remind, edit amount with a reason, history).
5. **My Day:** my bills, totals, cash / UPI / udhar, my expenses + Add expense, Log out. **No cost or profit.**

### Owner (bottom tabs: Analytics · Stock · Repair · Customers · More)
1. **Analytics** (the first tab; no Today tab):
   - Day / Month / Year with any past date; category filter;
   - Sales, Profit, Expenses, Net with ▲▼; bills; cash / UPI / udhar;
   - the **Stock / Repair / On-spot / Pre-order** split; a bar chart (tap to drill down);
   - Day: everything sold (below-minimum rows in red), expenses, udhar given and collected;
   - **Repairs by code**, top items, by category, CSV export.
2. **Stock:**
   - Add item (Simple or With codes); Import Excel;
   - per item: ⓘ cost, Restock, low-stock limit (Save / Apply to category);
   - Reorder → Done (qty + cost → stock) or Delete.
3. **Repair:** repair codes (code, name, cost behind ⓘ), "Done N times this month", add / edit / delete.
4. **Customers:**
   - filters (Today / This week / Bought item / Udhar / Offers OK);
   - select → Send offer queue / Add to list / Export .vcf / Copy numbers;
   - customer sheet with "Bought, by day".
5. **More:** Workers (profiles, add, reset password, disable) · Ledger & expenses · Categories · Message templates · Cost PIN · Activity log · Devices · Shop settings · Log out.

## Security: protecting the owner's data
No system is "unhackable". The goal is layers: getting the owner's data would need several protections to fail at once, any damage stays limited, and everything can be recovered.

### 1. Database (the main wall)
- **Row Level Security on every table, default deny.** A table with no policy returns nothing. Supabase's Security Advisor must show zero warnings before each checkpoint.
- **Private data in a private schema:** costs, profit views, PIN hashes and the audit log live in a `private` schema that is **not exposed to the web API at all**. They're reachable only through a few checked database functions (`reveal_cost`, owner analytics) that confirm the caller is the owner first.
- **All writes go through checked functions** (`record_bill`, `restock`, `edit_price`, `pay_udhar`…), not raw table updates:
  - the server sets the worker id and time from the login, never from the phone;
  - it validates every number (qty > 0, price ≥ 0, stock can't go negative);
  - it rejects unknown fields.
- **A worker can't change their own role** or anyone's profile. Roles are changed only by the owner through a checked function.
- **The anonymous (logged-out) role gets no access** to any table.
- SSL enforced on database connections.

### 2. Logins
- **No public sign-up.** Only the owner creates worker accounts.
- **Owner 2-step login with a code sent to his Gmail:**
  1. The owner enters his password on a phone or computer that hasn't been verified yet.
  2. The server creates a **9-character one-time code** (letters and digits, shown as `K7P-4QX-9MZ`, without look-alikes like 0/O or 1/I) and **emails it to the owner's Gmail**. The email names the device and time and says "Not you? Change your password".
  3. He types the code → that device is **verified and stays logged in**. No code is needed again on that device unless he logs out or uses "Log out all devices".
  - Rules: the code works **once**, expires in **10 minutes**, 5 wrong tries cancels it, "Resend" after 60 seconds, max 5 codes an hour. Only a hash of the code is stored.
  - **A code is also required** to change the cost PIN, the login password or the email address, and to add a worker.
  - Owner-only data (costs, profit, analytics, customer list) needs a **verified session**. A stolen password alone is useless without his Gmail.
  - The owner's **Gmail must have Google's own 2-Step Verification turned on**, since it now acts as the key.
  - Emails are sent by a server function through **Gmail SMTP** from a separate sending account (e.g. `shelflekha.codes@gmail.com`), never the owner's personal Gmail. The App Password stays in Supabase secrets. Limit: ~500 emails/day (the shop needs a handful). If Google blocks the server login, switch to Resend.
- Workers log in with name + password only (no email code), since they have no access to owner data.
- Passwords: at least 10 characters; Supabase's built-in rate limiting on login attempts.
- **Cost PIN:** stored hashed (bcrypt), checked on the server, 5 wrong tries → 5-minute lock, every attempt logged.
- **Sessions: no auto-logout.** Both stay logged in until they log out. For safety instead:
  - **"Log out all devices"** for a lost phone (owner and worker);
  - the owner can **disable a worker instantly**, which ends that worker's access at once;
  - **More → Devices** lists every logged-in device, and the owner can log out any one of them;
  - keep the phone's own screen lock (PIN or fingerprint) on, since the app stays open.
- Login redirect URLs restricted to the app's own address only.

### 3. Secrets and keys
- The app contains only the Supabase **public (anon) key**, which is safe only because of the rules above. The **service (master) key never goes into the app or git**. It lives only server-side: in Supabase Edge Functions (provided by Supabase, used by `manage-worker`) and in GitHub Actions secrets (for backups).
- `.env` is in `.gitignore`; GitHub secret scanning is turned on; a key gets rotated immediately if it ever leaks.
- **2FA on every account that controls the app**: GitHub, Supabase, Cloudflare, the email-sending account, and **the owner's Gmail (required, since his login codes go there)**. The owner is added as co-owner, and passwords are never shared in chat.

### 4. The web app and hosting
- **HTTPS only**, with HSTS.
- **Security headers** (Cloudflare Pages `public/_headers`):
  - a strict **Content-Security-Policy**: scripts only from the app itself, connections only to our Supabase project URL, `frame-ancestors 'none'`;
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`;
  - `Permissions-Policy` turning off camera, microphone and location;
  - no inline scripts.
- **CORS:** never `*`. Any server function we add (backups, later the WhatsApp API) answers only the app's exact domain(s). Supabase's own data API can't be CORS-restricted, which is why the database rules above are the real protection.
- **No HTML injection:** React escapes text and we never use raw HTML. The Excel/CSV import is validated. CSV export neutralises formula injection (cells starting with `= + - @`).
- The offline cache (PWA) stores only the app's code and design, **never shop data, costs or login tokens**.
- Few dependencies, versions pinned, `npm audit` + Dependabot alerts on GitHub.

### 5. Activity log (the owner sees everything)
- An **append-only audit log**, which nobody can edit or delete, not even from the app: logins (device + time), failed logins, cost reveals, PIN changes, bill undos, udhar and pre-order price edits, pre-order deletes, stock and cost changes, worker enable/disable.
- Owner screen **More → Activity**, with filters. Unusual events are highlighted: a new device, many failed PINs, deletions.

### 6. Backups and recovery
- Nightly backup, **encrypted before upload** (`age`/GPG). The decryption key is kept offline by the owner and the developer.
- Backups kept for 30 days; **a test restore once a month** into the test project.
- Written steps for "phone lost", "password leaked" and "data wrong": what to click and in what order.

### 7. Checking it
- Before go-live, a **security checklist run**: try to break in as the worker and as a logged-out visitor (read costs, change role, sell as another worker, negative qty, call owner functions); check headers with securityheaders.com; Supabase Security Advisor clean; `npm audit` clean.
- Re-run the checklist after every database change.

## Price codes are optional, per item
- When adding or editing an item, the owner picks **how its price is set**:
  - **Simple (no code):** one cost price + minimum price for the item (e.g. Type-C cable, cost ₹45, min ₹120). The worker picks the item by name and types the price sold at.
  - **With codes:** for items with several qualities at different costs (e.g. folder `OA` = ₹500, `OB` = ₹510). Add as many codes as needed, each with its own cost, minimum price and (optionally) its own quantity. The worker sells by typing the code or picking the quality.
- The owner can switch an item between the two at any time; past sales keep the cost they were sold at.
- Profit is worked out the same way either way: price sold at − cost (from the item or from the code). All costs stay owner-only behind ⓘ + PIN.
- The Excel import has optional `code` columns: a blank code means a simple item.

## Categories and filters
- **One level only: categories, no types.** The owner adds, hides or shows categories (More → Categories). A hidden category keeps its old sales in reports.
- **Stock entry:** Add item → category (remembered for the next item) → name → fits which phones → location, suggested price, qty, low alert → price setup.
- **Filters wherever stock appears** (Stock, the Bill item picker, owner Stock): category chips, phone model or item search, and In stock / Low / Out.
- **Analytics** filters by category. Repair and on-spot lines have no category, and expenses aren't split by category.

## Who can do what
| Action | Owner | Worker |
|---|---|---|
| See cost price / min price / purchase price / repair cost | **Private**: only via ⓘ + PIN | **Never**, anywhere |
| See profit, analytics, ledger, worker profiles | Yes ("Hide amounts" toggle) | No |
| Set costs, price codes, repair codes | **Yes, only here** | No |
| Add / edit items, restock, import, set low-stock limits | **Yes, only here** | No (stock only goes down through bills) |
| Add or hide categories | **Yes, only here** | No (uses them to filter) |
| Bill stock, repair and on-spot lines | Yes | Yes (types the CP only for on-spot lines) |
| Pre-orders: create, mark bought (with cost), deliver, bargain, delete with Undo | Yes | Yes |
| Udhar: take payment, edit amount with a reason (logged) | Yes | Yes |
| Reorder list: add, send on WhatsApp | Yes | Yes |
| Reorder list: Done → stock up, Delete | **Yes, only here** | No |
| Add expenses | Yes | Yes (saved with who added it) |
| Add and search customers | Yes | Yes (search only, no history) |
| Full customer list, history, lists, offers, exports | Yes | No |
| Worker accounts, cost PIN, templates, shop settings, activity, devices | Yes | No |
All of this is enforced in the database (RLS + checked functions), not just hidden in the UI.

## "i" button: check cost privately in front of a customer
- On the owner's Stock and Repair screens, **cost price and minimum price are never shown by default**. Each item and repair code has a small **ⓘ** button instead.
- Tap ⓘ → asks for the **cost PIN/password**, which is separate from the login password so it's fast at the counter.
- **Owner sets and changes it himself:** More → Cost PIN.
  - A **4–6 digit PIN**, set on first use.
  - **Change:** enter the current PIN → the new PIN twice → saved.
  - **Forgot:** the owner's login password + an email code → set a new PIN.
  - Option for how long the cost stays visible after unlocking (5 / 10 / 30 seconds).
  - Only the owner account can see or change this setting; the PIN is stored hashed.
- After the correct PIN, a small panel shows **cost + minimum price** (and the codes with their costs) for the chosen 5 / 10 / 30 seconds, then hides itself. It also hides at once on tap, on switching screens, or when the app goes to the background.
- **Secure by design:** the cost isn't loaded onto the screen beforehand. The ⓘ panel asks the server (`reveal_cost` database function) only after the PIN is verified, and the PIN is stored hashed. 5 wrong tries → locked for 5 minutes.
- **Workers don't get the ⓘ button**, and the server refuses cost requests from worker accounts.
- The Analytics pages (profit totals) are admin-only. A **"Hide amounts" eye toggle** in the admin header blurs all ₹ figures in one tap, for when a customer is standing near.

## Customer on every sale
- The Bill screen has a **Customer** step (optional for cash/UPI, **required for udhar**; pre-orders always need a customer):
  - **Search**: type a name or the last digits of the number → tap to select (shows any udhar balance).
  - **+ New customer**: name + mobile number (10-digit check, duplicate-number warning) + "OK to send offers on WhatsApp" tick → saved and selected in one step.
  - **Walk-in**: skip with no customer.
- Every sale is linked to the customer, so the **owner's Customers screen** builds itself: number, total spent, last visit, **items bought each day**, status (udhar / pre-order / opted in).
- From there the owner filters (e.g. today's buyers, bought covers, this week) → select → **Add to list / Send offer** (the broadcast flow above).
- The worker can add and select customers; the **full customer list with purchase history and numbers for broadcasting is in the owner account**. The worker sees only the name and number search inside Bill, Orders and Customers.

## UI design: phone-first, minimal, but polished
Designed for a 360–414px phone held in one hand at a busy counter, then scaled up for tablet and desktop. No logos, brand badges, gradients or decorative art: the polish comes from spacing, type, alignment and clear hierarchy.

### Look
- **Colours:** off-white background `#F7F7F5`, white cards, ink text `#16181D`, muted text `#6B7280`, hairline borders `#E7E7E4`. **One accent: deep teal `#0F766E`** for primary buttons, active tab and focus. Status colours only for meaning: green = in stock / paid, amber = low / due, red = out / overdue / udhar.
- **Dark mode:** `#0E1012` background, `#16191D` cards, the same teal lightened (`#2DD4BF`).
- **Type:** Inter (one family). Big numbers 28–34px semibold with tabular figures; titles 20px; body 15–16px; labels 13px muted. Indian ₹ format everywhere.
- **Shape and spacing:** 16px page padding, 12px gaps, 14px card radius, subtle 1px border with no heavy shadows. Icons: thin lucide outline, 20px, always with a text label.
- **Touch:** every tap target ≥ 48px; primary actions in the bottom thumb zone; numeric keypad (`inputmode="numeric"`) for all ₹/qty fields; no hover-only actions.
- **Motion:** only a quick 150ms fade for sheets and toasts; nothing that can hide content.

### Building blocks
- **Bottom tab bar** (5 tabs, icon + label) and a **sticky screen header** (title left; search/ⓘ/eye toggle right).
- **Bottom sheets** instead of centred popups on phones (slide up, drag-handle, Save button pinned at the bottom above the keyboard); centred dialog on desktop.
- **List rows:** title, sub-line (location / code / time), right-aligned amount or qty pill. Swipe-free; actions are buttons.
- **Stat tiles:** label, big number, small ▲/▼ change. Max 2 per row on phone.
- **Segmented control** for Day/Month/Year, Cash/UPI/Udhar.
- **Status pills:** "In stock 12", "Low 2", "Out", "Udhar ₹400", "Bought".
- **Empty states:** one line of text + the one action to take (e.g. "No stock yet. Import from Excel").
- **Toasts:** "Bill saved · ₹650 · 7 left" at the bottom, with Undo for 5 seconds.
- **Masked money:** cost shows `₹ ••••` with ⓘ; the "Hide amounts" eye blurs all ₹ on admin screens.

### Screens
Every screen's layout follows the approved click-through. There are no separate wireframes.

### Desktop and tablet
The same screens: the tab bar becomes a left sidebar, lists become tables, and sheets become centred dialogs. No separate design is needed.

## Worker bills → owner analytics (direct, live)
- There is **one shared database**. A worker's bill is written once by `record_bill` (sales + sale_lines), with no separate sync or approval step.
- In the same transaction the server **reduces stock** for stock lines and copies each line's **cost and min** into `private.sale_line_costs`. The cost comes from the price code, the item or the repair code; for on-spot lines it's the CP the worker typed; for pre-order lines it's the cost entered at Mark bought. Profit is fixed at billing time.
- The owner's **Analytics, Ledger and worker profiles** read those same rows through owner-only functions, so a bill counts immediately.
- **Live updates:** the owner's app subscribes to Supabase Realtime and refreshes within seconds of a worker's bill, udhar payment, pre-order delivery or expense.
- Every entry stores **who made it**.

## Real data only (no demo data)
- The app starts **empty**: no sample stock, bills, customers or orders. Mock data exists only in `src/ports/mock/` for `VITE_DATA_MODE=mock`.
- **First-time setup:** the owner account is created once (see the deploy steps) → shop name → workers → repair codes → stock.
- **Getting stock in fast:** **Import from Excel/CSV** (template: name, category, fits, location, qty, price, cost, min, code; a blank code = simple item) plus Add item. A ready list of common phone models is pre-filled for the "fits" picker.
- Testing uses the separate Supabase **test** project, so test entries never mix with real data.

## Reuse from the click-through
- `clickthrough/src/ui.tsx` → `src/components/ui.tsx` (same look; demo controls removed).
- `clickthrough/src/components/*` → shared sheets in `src/components/`, rewired from the in-browser store to `src/ports`.
- `clickthrough/src/format.ts` → `src/lib/format.ts`; the pure helpers in `store.tsx` (`stockState`, `searchItems`, `findCode`, `totals`, `udharBalance`) → `src/lib/logic.ts` with tests.
- `clickthrough/src/sample.ts` → the deterministic mock data in `src/ports/mock/` (mock mode only).
- Prototype v1 (`src/pages`, `src/data/seed.ts`, `src/lib/db.ts`) is deleted; nothing from it ships.

## Build order
0. **Stage 0 (Main):**
   - git and docs; contracts + ports (mock + Supabase);
   - shared UI + app shell + role guard;
   - SQL schema, RLS, checked functions, audit, security tests;
   - Edge Functions (`send-code`, `manage-worker`); headers;
   - deploy "hello + login" to Cloudflare Pages against the test project.
1. **Stage 1 (A–D in parallel, mock mode):** every screen from the click-through. CHECKPOINT 1 (by the Integrator) = owner demo on his phone.
2. **Stage 2:** switch to the test Supabase project, apply the owner's feedback, run the security checks. CHECKPOINT 2 = two-phone test.
3. **Stage 3:** polish, PWA, encrypted backups, production project, real stock import. CHECKPOINT 3 = go live.

## Open points to confirm with the owner (built with a safe default)
- **Sold below minimum price:** default is to **allow it but flag it red in the admin's worker profile**. Ask if he'd rather block it.
- Should a worker be able to **undo** a bill after saving? Default: the same worker within 10 minutes; after that only the owner.
- Can the worker add **new customers and new items**? Default: customers yes, items owner only.
- Udhar limit per customer? Default: none.

## Verification
- `npm run build` passes; `npm run test` is green; the app runs against the **test** Supabase project.
- A fresh database opens empty. Import a 20-row CSV → the items appear in Stock with the right qty and location; costs are visible only through the owner's ⓘ.
- **Privacy check:** logged in as the worker, query `items`, `price_codes`, `repair_codes`, `sales`, `customers` and every `private.*` table, and call every owner function, through the Supabase client in the browser console → no cost, min or profit anywhere; owner functions denied.
- **ⓘ button:** on owner Stock → the cost is not in the page (DOM / network) → a wrong PIN is refused and logged → the correct PIN shows the cost for the set seconds, then it hides. A worker has no ⓘ, and calling `reveal_cost` as the worker is denied.
- **Cost PIN:** change it (old PIN required) → the old one fails and the new one works; Forgot needs the password + an email code.
- **Bill:** one bill with `OA` ₹650, repair `F1` ₹1,500 and an on-spot cover (CP ₹80, SP ₹200) → stock −1 for `OA` only → Analytics shows the Stock / Repair / On-spot split correctly and `F1` under Repairs by code → the worker's My Day shows the bill without profit.
- **Two-phone test:** the worker bills `OA` at ₹650 → **without refreshing**, the owner's Analytics and that worker's profile add ₹650 sales / ₹150 profit within seconds.
- **Undo:** the worker undoes a bill within 10 minutes → stock comes back and Analytics drops it; after 10 minutes the worker's undo is refused.
- **Reorder:** the worker adds an out-of-stock item and sends the list on WhatsApp; there's no Done button, and a direct update is denied → the owner marks Done with qty 10 + cost → stock = 10.
- As the worker, try to add an item, change qty, edit a cost or a repair code through the Supabase client → all denied.
- **Pre-order:** total ₹1,500, advance ₹500 → Mark bought (cost ₹900) → Tell customer opens WhatsApp with the text → Delivered at a final price of ₹1,400 (₹400 refused: below the advance) → a Pre-order sale of ₹1,400 with ₹500 profit; the Ledger shows ₹500 on the advance day and ₹900 on delivery day. Delete with × → Undo brings it back.
- **Customer on a bill:** the worker bills with + New customer → it appears in the owner's Customers under today; a second bill to the same number finds the same customer; udhar without a customer can't be saved.
- **Udhar:** ₹1,000 → pay ₹600 → balance ₹400 → pay ₹400 → removed from the list.
- **Udhar edit:** ₹5,000 → the worker edits it to ₹4,900 (Bargain) → the history shows the change and who made it, it appears in Activity, and an edit below the amount already paid is refused.
- **Optional codes:** a simple item (cable, cost ₹45) and a coded item (`OA` ₹500, `OB` ₹510). Bill the cable at ₹150 → profit ₹105; `OB` at ₹700 → profit ₹190. Changing a cost later keeps old bills' profit. A repair code `OA` is refused (code already used).
- **Categories:** tap Cables → only cables; add "Smart watches" as the owner → it shows in the worker's chips; the worker can't add categories; Analytics filtered to Cables matches the sum of cable lines.
- **Low-stock limit:** the limit is 3 and qty is 5 → bill 2 → it shows **Low** on both phones; the worker can't change the limit.
- **Expenses:** the worker adds ₹40 tea from My Day → the owner's Ledger shows it with the worker's name, and Analytics' Expenses includes it.
- **Customers:** filter Today → select all → Send offer → the queue shows only "offers OK" customers → Open WhatsApp opens the right chat with the name filled in.
- **Export contacts:** 5 customers → the .vcf imports with names and +91 numbers; Copy numbers fills the clipboard. CSV exports neutralise cells starting with `= + - @`.
- **Backup:** run the backup workflow → an **encrypted** file → decrypt and restore into the test project → the data matches.
- **Security, as the worker:** read `private.*` → denied; change own role → denied; insert a bill with another worker's id → the id is replaced by the logged-in user; qty −5 or price −1 → rejected.
- **Security, logged out:** every table and function → denied.
- **Owner email code:**
  - a new device gets a 9-character code within a minute;
  - without it, Analytics, costs and the customer list are denied;
  - the code fails after 10 minutes, after one use and after 5 wrong tries;
  - the verified device stays logged in after reopening;
  - "Log out all devices" → the next login asks for a code again.
- No auto-logout: hours later, both phones are still logged in.
- **Audit log:** a cost reveal, a wrong PIN, an udhar edit and a pre-order bargain each appear in More → Activity; deleting a log row → denied.
- **Headers:** securityheaders.com grade A; the CSP blocks an injected outside script; Edge Function CORS answers only the app's domain.
- Supabase Security Advisor: no warnings. `npm audit`: no high or critical issues.
- **Lost phone drill:** Log out all devices + disable the worker → the old session is denied on its next request.
- Install from the phone browser → opens full screen; log in as each role.
