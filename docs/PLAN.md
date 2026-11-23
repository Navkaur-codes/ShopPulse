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
- `preorders`: status `advance | bought | delivered`, `cost` (set at Mark bought), `deleted_at` (soft delete); price edits in `price_edits`.
- `expenses.added_by` (worker or owner).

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
| App | Existing React + Vite + TypeScript + Tailwind (reuse the code) |
| Online data + login | **Supabase free tier**: Postgres, Auth (password login), Realtime (owner sees worker sales live) |
| Privacy & security | **Row Level Security** + a private schema for costs, an owner 2-step login with a code emailed to his Gmail, checked write functions, an audit log, strict security headers and encrypted backups (see Security). |
| Email codes | Supabase Edge Functions `send-code` / `verify-code` sending through **Gmail SMTP** from a **dedicated sending Gmail** (2-Step on, App Password stored only in Supabase secrets, port 465 SSL). Fallback: Resend (only the mail-sending file changes). CORS limited to the app's domain. |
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
- `profiles`: user id, name, role `admin|worker`, active
- `categories`: name, `parent_id` (null = main category, set = a **type** under it), sort order, active. E.g. **Cables** → Type-C to Type-C, USB to Type-C, Lightning, Micro-USB, AUX, OTG; **Covers** → Silicone, Flip, Armor, Glitter; **Glass** → 9D, Privacy, Camera lens. A pre-filled starter list the owner can edit. *Visible to all; only the owner adds, renames or hides them.*
- `items`: name, `category_id` (main) + `type_id` (optional), fits (models / port / all), location, qty, low_at, suggested price, **`uses_codes` (yes/no)**. *Visible to all.*
- `item_costs`: item → cost price, min sell price, for **items without codes**. **Admin only.**
- `price_codes` (**optional per item**): code (`OA`), item_id, quality label ("Folder – Quality A"), qty per quality (optional). *Visible to all.*
- `price_code_costs`: code → cost price, min sell price. **Admin only.**
- `sales`: date, worker_id, customer_id?, payment `cash|upi|udhar`, note
- `sale_lines`: sale_id, item_id, code, qty, sold_price. A DB trigger **reduces stock** and copies the cost into `sale_line_costs` (**admin only**), so profit is fixed at the time of sale.
- `customers`: name, phone, status flags (pre-order / udhar), `offers_ok` (+ date), `opted_out_at`, `exported_at` (last contacts export)
- `customer_lists` (name) + `customer_list_members` (list, customer, added_at, added_by)
- `messages`: customer, type (offer / order ready / udhar reminder / reorder), text, `opened_at` (when WhatsApp was opened to send), sent_by
- `message_templates`: name, body with placeholders `{name} {item} {balance} {shop}`, editable by the owner
- `preorders`: customer, item, model, total, advance, status (advance → bought → ready → delivered / cancelled), ready message sent at
- `udhar`: customer, amount, sale_id, worker; `udhar_payments` for part-payments; `udhar_adjustments` (old amount, new amount, reason e.g. "bargain", by whom, when); balance = amount − payments − discounts; **hidden from the list once the balance reaches 0** (kept in history)
- `items.low_at`: the **low-stock limit, set by the owner** per item; `settings.default_low_at` (e.g. 3) is pre-filled for new items
- `reorders`: item (or free text), qty needed, status pending → sent → done/deleted, added_by; on Done: qty bought (+ cost, admin only) → stock goes up
- `expenses`: admin only
- `private.audit_log`: who, what, when, device, old/new values. **Insert-only; no update or delete for anyone through the app.**
- `private.cost_pin`: PIN hash, failed attempts, locked-until
- `private.login_codes`: user, code hash, purpose (login / change PIN / change password / add worker), expires_at, attempts, used_at
- `private.verified_devices`: user, session id, device name, verified_at, last_seen. Owner-only functions check that the current session is listed here.
- **Views** (admin only): daily/monthly sales, profit, net profit, per-worker summary, items sold out today

## Screens

### Login
Name/username + password (Supabase Auth, usernames mapped to internal emails). Admin creates worker accounts and resets their passwords.

### Worker (bottom tabs: Stock · Sell · Orders · Customers · My Day)
1. **Stock**: search by phone model or item, see qty and location; no cost shown. Out of stock → **Add to reorder** or **Pre-order**.
2. **Sell**: pick an item (search, or category → type filters) **or type the code (`OA`)** for coded items → qty → **price sold at** → customer (optional; required for udhar) → Cash / UPI / Udhar → Save. Stock drops and the sale reaches the owner instantly.
3. **Orders**:
   - *Pre-orders:* take an advance; mark Bought → Ready → **"Tell customer"** (WhatsApp with an editable message, or **Call**) → Delivered (collect the balance).
   - *Reorder list:* see and add items; **Send list on WhatsApp**. (Marking Done / adding to stock is owner-only.)
4. **Customers**: list and add; **Udhar list** with balance, take a part-payment, send a reminder; the entry disappears when fully paid.
   - **Edit udhar** (bargain): tap the udhar → **Edit amount** → enter the new amount (e.g. ₹5,000 → ₹4,900) + reason (Bargain / Mistake / Other) → Save. The history shows "₹5,000 → ₹4,900 · Bargain · Aman · 12 Nov". The ₹100 difference counts as a **discount**, so the owner's profit drops by ₹100 automatically. If the customer then pays ₹4,900, it's cleared and drops off the list.
5. **My Day**: today's sales: item, code, qty, price sold at, totals. **No cost or profit.**

### Admin (everything the worker has, plus)
1. **Today**: sales, net profit, cash/UPI/udhar split, what left stock today, low-stock items, live feed of worker sales.
2. **Analytics** with three tabs: **Day · Month · Year** (+ custom range):
   - Each tab shows **Sales, Profit, Expenses, Net profit**, number of bills, and a cash / UPI / udhar split, each compared with the previous day/month/year (▲/▼).
   - Day: a **date picker (any past date, ‹ › for previous/next day)** → that day's totals, hour-by-hour sales, and the **full list of everything sold**: time, item, code, qty, price sold at, profit, worker, customer, payment (cash/UPI/udhar). Also that day's expenses, udhar given/collected, pre-orders delivered, and items that went out of stock. Tapping a bar in the Month view opens that day. Month: a bar per day. Year: a bar per month + yearly totals.
   - Top items, top categories, per-worker totals for the selected period; CSV export.
   - Simple charts (2–3 per tab), reusing `src/components/charts.tsx`.
3. **Workers**: list → **worker profile**: sales by day, each item + code + sold price + cost + profit, totals; sales below the minimum price highlighted. Add a worker, reset a password, deactivate.
4. **Items & price codes** (the only place stock and costs come in): **low-stock limit** field on every item ("Show Low when qty ≤ [3]") + a default in Settings + "apply to whole category" shortcut; items at or under the limit show a **Low** pill everywhere, appear on Today → Low stock, and can be sent to the reorder list in one tap. add/edit items; per item, add codes with **cost and minimum price**; restock with qty + purchase cost; **Reorder list → Done** (enter qty bought + cost → added to stock) or Delete; Excel/CSV stock import. Cost fields are shown masked (••••) with ⓘ to reveal.
5. **Customers**: everyone with status chips (bought / pre-order / udhar / offers OK) and what they bought each day. Filter (today, this week, item bought, status) → select all →
   - **Send offer** → pick a template → send queue (one customer at a time: Open WhatsApp → Send → Next), customers without "offers OK" skipped;
   - **Add to list** (in-app lists like "Offers", "Cover buyers");
   - **Export contacts (.vcf) / Copy numbers** → for the WhatsApp broadcast list.
   A message history shows who was messaged and when.
6. **Ledger**: every sale, expense, purchase, udhar and advance; add expenses.
7. **Settings**: shop name, supplier WhatsApp number, message templates (order ready, udhar reminder, offer, reorder list).

## Security: protecting the owner's data
No system is "unhackable". The goal is layers: getting the owner's data would need several protections to fail at once, any damage stays limited, and everything can be recovered.

### 1. Database (the main wall)
- **Row Level Security on every table, default deny.** A table with no policy returns nothing. Supabase's Security Advisor must show zero warnings before each checkpoint.
- **Private data in a private schema:** costs, profit views, PIN hashes and the audit log live in a `private` schema that is **not exposed to the web API at all**. They're reachable only through a few checked database functions (`reveal_cost`, owner analytics) that confirm the caller is the owner first.
- **All writes go through checked functions** (`record_sale`, `restock`, `edit_udhar`…), not raw table updates:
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
- The app contains only the Supabase **public (anon) key**, which is safe only because of the rules above. The **service (master) key never goes into the app or git**. It lives only in GitHub Actions secrets (for backups).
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
- An **append-only audit log**, which nobody can edit or delete, not even from the app: logins (device + time), failed logins, cost reveals, PIN changes, sale edits/deletes, udhar edits, stock changes, worker enable/disable.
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

## Categories, types and filters
- **Two levels:** main category → type. Selecting a main category shows **every type under it**: tapping **Cables** lists all cables (Type-C, Lightning, Micro-USB, AUX, OTG…). Type chips then narrow it ("Cables › Type-C only").
- **Stock entry:** Add item → pick category → pick type (or "+ New type" for the owner) → fits which phones → qty, location, price setup. The category and type are remembered for the next item, so entering 20 cables in a row is quick.
- **Filters everywhere stock appears** (Stock, Sell item picker, Items & codes, Reorder list):
  - category chips across the top (All · Glass · Covers · Cables · Chargers · Audio …);
  - type chips under them after a category is chosen;
  - plus phone model search, "In stock / Low / Out", and location.
- **Analytics** can also filter by category and type (e.g. sales and profit of all cables this month, or only Type-C).
- **Managing the list (owner only):** Settings → Categories: add, rename, reorder, hide a category or type, and move items between types. A hidden type keeps its old sales in reports.

## Who can do what
| Action | Owner (admin) | Worker |
|---|---|---|
| See cost price / min price / purchase price | **Private**: only via ⓘ + PIN | **Never**, anywhere |
| See profit / analytics | Yes (Analytics pages, "Hide amounts" toggle) | No |
| **Set cost price, price codes (OA = ₹500)** | **Yes, only here** | No |
| Choose an item's price setup (simple or with codes) | **Yes, only here** | No |
| Add, rename or hide categories and types | **Yes, only here** | No (uses them to filter) |
| Filter stock by category, type, model | Yes | Yes |
| **Add new items / new stock / restock / adjust qty** | **Yes, only here** | No (stock only goes down through sales) |
| **Set the low-stock limit** (per item + default) | **Yes, only here** | No (sees the "Low" pill) |
| **Edit udhar amount** (bargain, e.g. ₹5,000 → ₹4,900) | Yes | Yes, with a reason; logged and shown to the owner |
| Reorder list: add items, send on WhatsApp | Yes | Yes |
| Reorder list: **Done → add qty to inventory**, delete | **Yes, only here** (enters qty + cost) | No |
| Record sales (code + sold price), pre-orders, udhar, payments | Yes | Yes |
| Add customers | Yes | Yes |
| See stock qty, location, suggested price | Yes | Yes |
| Worker accounts, PIN, message templates, broadcast send | Yes | No |
All of this is enforced in the database (RLS + database functions), not just hidden in the UI.

## "i" button: check cost privately in front of a customer
- On the Stock, Sell and item screens, **cost price and minimum price are never shown by default, even for the admin**. Each item has a small **ⓘ** button instead.
- Tap ⓘ → asks for the **cost PIN/password**, which is separate from the login password so it's fast at the counter.
- **Owner sets and changes it himself:** Settings → "Cost price lock".
  - On first setup the owner chooses the type: **4–6 digit PIN** or a **password**.
  - **Change:** enter the current PIN → the new PIN twice → saved.
  - **Forgot:** confirm with the owner's login password → set a new PIN.
  - Option for how long the cost stays visible after unlocking (5 / 10 / 30 seconds).
  - Only the owner account can see or change this setting; the PIN is stored hashed.
- After the correct PIN, a small panel shows **cost + minimum price** (and the codes with their costs) for **10 seconds**, then hides itself. It also hides at once on tap, on switching screens, or when the app goes to the background.
- **Secure by design:** the cost isn't loaded onto the screen beforehand. The ⓘ panel asks the server (`reveal_cost` database function) only after the PIN is verified, and the PIN is stored hashed. 5 wrong tries → locked for 5 minutes.
- **Workers don't get the ⓘ button**, and the server refuses cost requests from worker accounts.
- The Analytics pages (profit totals) are admin-only. A **"Hide amounts" eye toggle** in the admin header blurs all ₹ figures in one tap, for when a customer is standing near.

## Customer on every sale
- The Sell screen has a **Customer** step (optional for cash/UPI, **required for udhar and pre-orders**):
  - **Search existing**: type a name or the last digits of the number → tap to select (shows past purchases and any udhar balance).
  - **+ New customer**: name + mobile number (10-digit check, duplicate-number warning) + "OK to send offers on WhatsApp" tick → saved and selected in one step.
  - **Walk-in**: skip with no customer.
- Every sale is linked to the customer, so the **owner's Customers screen** builds itself: number, total spent, last visit, **items bought each day**, status (udhar / pre-order / opted in).
- From there the owner filters (e.g. today's buyers, bought covers, this week) → select → **Add to list / Send offer** (the broadcast flow above).
- The worker can add and select customers; the **full customer list with purchase history and numbers for broadcasting is in the owner account**. The worker sees only the name and number search inside Sell, Orders and Udhar.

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
- **Status pills:** "In stock 12", "Low 2", "Out", "Udhar ₹400", "Ready".
- **Empty states:** one line of text + the one action to take (e.g. "No stock yet. Import from Excel").
- **Toasts:** "Sale saved · Stock 7 left" at the bottom, with Undo for 5 seconds.
- **Masked money:** cost shows `₹ ••••` with ⓘ; the "Hide amounts" eye blurs all ₹ on admin screens.

### Worker screens (tabs: Stock · Sell · Orders · Customers · My Day)
```
STOCK                          SELL (bottom sheet / page)
┌──────────────────────────┐   ┌──────────────────────────┐
│ Stock              [🔍]  │   │ New sale                 │
│ [ Search model or item ] │   │ Code [ OA  ] → Folder A  │
│ Recent: Note 13 · A15 …  │   │ Qty  [ − 1 + ]           │
│──────────────────────────│   │ Sold at ₹ [ 650      ]   │
│ Redmi Note 13            │   │ + Add another item       │
│ Glass 9D     Rack G4  12 │   │ Customer [🔍 name/98…][+]│
│ Cover Silicone C6  Low 2 │   │ [Cash] [UPI] [Udhar]     │
│ Battery          Out  ⟳  │   │                          │
│   [Pre-order] [Reorder]  │   │ Total ₹650               │
└──────────────────────────┘   │ [      Save sale       ] │
                               └──────────────────────────┘
ORDERS: segmented [Pre-orders | Reorder]; each pre-order card: item, customer, balance, due;
  buttons [Bought] → [Tell customer (WhatsApp)] [Call] → [Delivered].
CUSTOMERS: search, list with pills (Udhar ₹400 / Pre-order); tab [Udhar] with balance + [Take payment].
MY DAY: bills count, total sold, list of today's sales (item · code · price). No profit.
```

### Owner screens (tabs: Today · Analytics · Stock · Customers · More)
```
TODAY                          ANALYTICS
┌──────────────────────────┐   ┌──────────────────────────┐
│ Today      [👁 hide] [⚙] │   │ [ Day | Month | Year ]    │
│ Sales ₹12,450  ▲8%       │   │ Sales ₹3.2L   Profit ₹98k│
│ Profit ₹3,980  Net ₹3,700│   │ Expenses ₹21k  Net ₹77k  │
│ Cash 40% · UPI 52% · U 8%│   │ ▂▃▅▂▆▇▅▃ (bar per day)   │
│──────────────────────────│   │ Top items · Top category │
│ Live sales               │   │ By worker: Aman ₹1.1L …  │
│ 4:12 Aman  Folder OA ₹650│   │ [Export CSV]             │
│ 4:05 Aman  Cable C   ₹199│   └──────────────────────────┘
│ Went out of stock today  │
│ Low stock (5) · Udhar due│
└──────────────────────────┘
STOCK (owner): same as the worker's + [Add item] [Import Excel] [Restock], ⓘ per item, Reorder → Done.
CUSTOMERS (owner): filters (Today / Week / Bought item / Udhar / Opted-in) → select → [Add to list] [Send offer].
MORE: Workers (profiles), Ledger & expenses, Message templates, Price codes, PIN & passwords, Backup/export.
```

### Desktop and tablet
The same screens: the tab bar becomes a left sidebar, lists become tables, and sheets become centred dialogs. No separate design is needed.

### Before full build
Build these screens first with **click-through UI only** (no database) so you can show the owner on a phone and adjust before wiring Supabase.

## Worker sales → owner analytics (direct, live)
- There is **one shared database**. When a worker saves a sale, it's written once to `sales`/`sale_lines`, with no separate sync, upload or approval step.
- At that moment a database trigger **reduces stock** and records the **cost from the price code** (admin-only), so the profit is calculated right away.
- The owner's **Today, Reports, Ledger, Workers profile and stock alerts** all read from those same tables (through admin-only views), so the worker's sale is **counted immediately** in daily/monthly sales, profit, net profit, top items and "what left stock today".
- **Live updates:** the owner's app subscribes to Supabase Realtime, so the numbers on the owner's phone update within seconds of the worker's sale, without refreshing.
- The same holds for udhar, pre-order advances and deliveries, reorder "Done" (stock in) and part-payments made by the worker: all show in the owner's analytics instantly.
- Every entry stores **which worker** made it, so the owner can see shop totals and per-worker totals.

## Real data only (no demo data)
- The app starts **empty**: no sample stock, sales, customers or orders. `src/data/seed.ts` and the "Reset demo data" button are removed.
- **First-time setup** (admin, one time): create the admin account → shop name → add the worker account(s) → add stock.
- **Getting existing stock in fast:** **Import from Excel/CSV** (template file: name, category, type, fits models, qty, location, cost, min price, and optional code columns; a blank code = simple item), plus the normal Add item form. A ready list of common phone models is pre-filled for the "fits which phone" picker, and the admin can edit it.
- Testing uses a **separate Supabase test project** (or a throwaway local one), so test entries never mix with the shop's real data.

## Reuse from the current code
- Formatting and dates: `src/lib/format.ts`, `src/lib/period.ts`
- Phone-model matching and stock status: `fitsModel`, `stockStatus`, `summarize` in `src/lib/db.ts` (moved to `src/lib/logic.ts`)
- Search logic from `src/pages/StockFinder.tsx`; the pre-order flow from `src/pages/PreOrders.tsx`; charts helpers from `src/components/charts.tsx`
- `src/components/ui.tsx` primitives (Modal via portal, Field, Segmented), restyled minimal

## Build order
0. **UI first**: new design system + all worker and owner screens as a phone-sized click-through (local placeholder state only, no database). Review on a real phone with the owner, then adjust.
1. **Supabase setup**: SQL schema, RLS policies (admin vs worker), stock and cost triggers, views; the phone-model list only (no shop data). Files: `supabase/schema.sql`, `supabase/phone_models.sql`. A first-time setup screen creates the admin; the admin adds workers. Stock import from Excel/CSV.
2. **App plumbing**: `@supabase/supabase-js` client (`src/lib/supabase.ts`), auth + role context, route guard (worker can't open admin pages), realtime refresh.
3. **Minimal design system**: rewrite `index.css`, `ui.tsx`, `Layout.tsx`; separate worker and admin tab bars.
4. **Worker screens**: Stock, Sell (code entry), Orders (pre-orders + reorder), Customers + Udhar, My Day.
5. **Admin screens**: Today, Reports, Workers + profile, Items & codes, Customers + broadcast export, Ledger, Settings.
6. **WhatsApp (wa.me)**: `src/lib/whatsapp.ts` (build links with the 91 prefix + URL-encoded text, fill templates, log to `messages`), the send-queue screen, `.vcf` export and copy numbers, Call buttons. (Meta API = optional later phase; it only replaces this file plus Edge Functions.)
7. **Safety and security**:
   - GitHub Actions: **encrypted** nightly backup + daily keep-alive; CSV export in admin Settings.
   - Security headers file; More → Activity (audit log); More → Devices.
   - Owner email code: Edge Functions `send-code` + `verify-code`, the code-entry screen, and the Gmail address setup (verified with a first code).
   - Security checklist run.
   - The database rules, private schema and checked write functions are built in step 1 and owned by Main.
8. **PWA + deploy**: `vite-plugin-pwa`, icons, deploy to Cloudflare Pages, install on two phones.
## Open points to confirm with the owner (built with a safe default)
- **Sold below minimum price:** default is to **allow it but flag it red in the admin's worker profile**. Ask if he'd rather block it.
- Should a worker be able to **edit or delete** a sale after saving? Default: only within 10 minutes; after that only the admin.
- Can the worker add **new customers and new items**? Default: customers yes, items admin only.
- Udhar limit per customer? Default: none.

## Verification
- `npm run build` passes; run `npm run dev` and test against the **test** Supabase project.
- A fresh database opens on the setup screen with everything empty; import a sample CSV of 20 items → they appear in Stock with the right qty and location, and the codes and costs are visible only to the admin.
- **Privacy check:** logged in as the worker, query `price_code_costs`, `sale_line_costs` and the profit views directly through the Supabase client in the browser console → they must return nothing or be denied.
- ⓘ button: on Stock as admin → cost not in the page (check the network tab/DOM) → wrong PIN refused → correct PIN shows the cost for 10 s, then it hides; as the worker there's no ⓘ, and calling `reveal_cost` directly is denied.
- Cost lock: the owner changes the PIN in Settings (old PIN required) → the old PIN no longer works on ⓘ and the new one does; "Forgot" with the login password resets it; the worker has no such setting.
- Analytics: switch Day / Month / Year → totals match the sum of the ledger entries for that period; the year view shows 12 monthly bars.
- Two-phone test (or two browsers): the worker sells `OA` at ₹650 → stock −1, and **without refreshing**, the admin's Today screen, the monthly report and that worker's profile all add ₹650 sales / ₹150 profit within seconds; the worker's My Day shows the ₹650 sale but no profit.
- Reorder: the worker adds an out-of-stock item to reorder → sends on WhatsApp; the worker has no Done button, and a direct database update from the worker is denied → the owner marks Done with qty 10 + cost → stock = 10.
- As the worker, try to add an item, change qty or edit a cost through the Supabase client → all denied.
- Pre-order: Ready → WhatsApp message opens with the custom text → Delivered → appears in the ledger.
- Customer on sale: the worker sells with **+ New customer** (name, number, opt-in) → it appears in the owner's Customers with that item under today; a second sale to the same number finds the existing customer (no duplicate); udhar without a customer can't be saved.
- Udhar: sale on udhar ₹1,000 → part-pay ₹600 → balance ₹400 → pay ₹400 → removed from the list.
- Udhar edit: ₹5,000 udhar → the worker edits it to ₹4,900 (Bargain) → balance ₹4,900, history shows the change and who made it, the owner's profit drops by ₹100 → pay ₹4,900 → cleared.
- Optional codes: add a simple item (Type-C cable, cost ₹45) and a coded item (folder `OA` ₹500, `OB` ₹510). The worker sells the cable by name at ₹150 → profit ₹105; sells `OB` at ₹700 → profit ₹190. Switching the cable to codes later keeps the old sale's profit.
- Categories: tap Cables → every cable type is listed; tap the Type-C chip → only Type-C; add a new type "USB-C 3A" as owner → it appears in filters on both phones; the worker can't add types; Analytics filtered to Cables matches the sum of cable sales.
- Low-stock limit: the owner sets the limit to 3 for an item with qty 5 → sell 2 → it shows **Low** on both phones and appears under Today → Low stock; the worker can't change the limit.
- Customers: filter today → select all → Send offer → the queue shows only "offers OK" customers → Open WhatsApp opens the right chat with the name filled in → Next moves on; the history logs each one.
- Export contacts: select 5 customers → the .vcf imports into phone contacts with the right names and +91 numbers; Copy numbers puts them on the clipboard.
- Order ready / udhar reminder / reorder list: each opens WhatsApp to the right number with the correct text (₹ amounts and item names right, special characters encoded).
- Backup: run the backup workflow manually once → an **encrypted** file appears in the backup repo → decrypt and restore it into the test project → the data matches.
- Security, as the worker (browser console, Supabase client):
  - read `private.*` or the profit views → denied;
  - change own role → denied;
  - insert a sale with another worker's id → the id is replaced by the logged-in user;
  - qty −5 → rejected.
- Security, logged out: every table and function → denied.
- Owner email code:
  - the owner logs in on a new device → a 9-character code arrives at his Gmail within a minute → entering it opens the owner screens;
  - without the code (password only), Analytics, costs and the customer list are all denied by the server;
  - the code fails after 10 minutes, after one use, and after 5 wrong tries;
  - the verified device stays logged in after closing and reopening the app;
  - "Log out all devices" → the next login asks for a new code;
  - changing the cost PIN asks for a code.
- No auto-logout: leave the app open for hours on both phones → still logged in.
- Audit log: a cost reveal, a wrong PIN and an udhar edit each appear in More → Activity; trying to delete a log row → denied.
- Headers: securityheaders.com grade A or better; the CSP blocks an injected outside script; server-function CORS returns only the app domain (an `Origin` from elsewhere gets no allow header).
- Supabase Security Advisor: no warnings. `npm audit`: no high or critical issues.
- Lost phone drill: "Log out all devices" + disable the worker → the old session gets denied on its next request.
- Install from the phone browser ("Add to Home screen") → opens full screen; log in as each role.
