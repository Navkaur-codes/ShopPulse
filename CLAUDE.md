# CLAUDE.md: ShelfLekha (permanent rules)

**App name: ShelfLekha.** Use it in the app title, PWA manifest, login screen, emails and docs. The shop's own name is a setting (Settings → Shop name), shown inside the app.

> Loaded on **every prompt**. These rules don't change between stages.
> What's true *right now* (stage, goals, temporary rules) is in `docs/claude-progressive.md`, imported at the bottom.
> Full plan: `docs/PLAN.md` · Log: `docs/progress.md` · Prompts: `docs/prompts.md` · Session briefs: `docs/context/`

## 1. Mission
A phone-first app for one mobile repair and accessories shop: **two logins (Owner and Worker) on their own phones, sharing live data.**
- The worker searches stock by phone model and bills a customer on one Bill screen: stock items (by item or price code), repair codes and on-spot items, each at the price actually charged.
- Stock drops automatically for stock lines; the owner sees sales, profit and analytics (split by Stock / Repair / On-spot / Pre-order) live.
- Costs and profit stay private to the owner.
- Also covered: udhar, pre-orders (advance → bought → delivered), reorder list, expenses, customers with purchase history, WhatsApp messages via `wa.me`.
- **UI spec:** the client-approved click-through at `D:\client-project-2\clickthrough` (read-only, not in git). Copy its screens and wording, never its data handling (see PLAN.md "Click-through → real build: security rules").

## 2. Non-negotiables (never break, never "temporarily" skip)
1. **Owner data is private by the database, not by the UI.** The worker must never be able to read cost price, min price, profit, price-code costs, customer exports or analytics, even from the browser console. Row Level Security on every table, default deny. Costs, PIN and audit log live in the `private` schema, reached only through checked functions.
2. **All writes go through checked database functions** (`record_bill`, `restock`, `edit_price`, `pay_udhar`, …). The server sets the user id and time and validates numbers (qty > 0, price ≥ 0, stock ≥ 0). No raw table writes from the app.
3. **No secrets in the app or git.** Only `VITE_SUPABASE_URL` and the anon key reach the browser. The service key, Gmail App Password and backup keys live only in Supabase secrets or GitHub Actions secrets. `.env` is gitignored; `.env.example` has names only. Never print a secret.
4. **Real data only.** No demo or seed shop data in production. Test against the **test** Supabase project, never the production one.
5. **CORS is never `*`.** Server functions answer only the app's own domain(s).
6. **Stay inside your session's owned paths** (§4). Shared code (contracts, ports, schema, shared UI) changes only through Main.
7. **The user does every git write.** Claude never runs `git add/commit/push/merge/rebase/reset/checkout --/restore/stash/clean` or deletes branches. Read-only git is fine. Raise a 📌 COMMIT CHECKPOINT (§5) and wait.
8. **Never weaken security to make something work.** If a rule blocks you, stop and ask Main or the user.

## 3. Architecture (one screen)
React 18 + Vite + TypeScript + Tailwind, installable web app (PWA)
→ `src/ports/*` (one data layer; `VITE_DATA_MODE=mock|supabase`)
→ Supabase (Postgres + RLS + Auth + Realtime) + Edge Functions (`send-code` via Gmail SMTP; `manage-worker` for worker accounts); codes are checked in SQL (`verify_login_code`)
→ hosted on Cloudflare Pages (free). Owner screens update live via Realtime. WhatsApp = `wa.me` links (user taps Send).

Roles:
- **Owner**: email code (9 characters, sent to his Gmail) on each new device; owner-only data needs a verified session.
- **Worker**: name + password. No auto-logout for either; "Log out all devices" and "Disable worker" instead.

## 4. Ownership map (each session in its own worktree and branch)
| Session | Branch | Folder | Owns (may edit) |
|---|---|---|---|
| Main | `main` | `D:\client-project-2` | `CLAUDE.md`, `docs/**`, `supabase/**` (schema, RLS, functions, Edge Functions), `src/contracts/**`, `src/ports/**`, `src/components/**` (shared UI), `src/app/**` (shell, routing, auth, role guard), `src/lib/**` except `whatsapp.ts`, configs (`package.json`, `vite.config.ts`, `tailwind.config.js`, `index.html`), `public/_headers` |
| A: Counter (worker) | `feat/counter` | `D:\client-project-2-A` | `src/features/worker/**` |
| B: Owner insights | `feat/owner` | `D:\client-project-2-B` | `src/features/owner/**` |
| C: Customers & orders | `feat/customers` | `D:\client-project-2-C` | `src/features/customers/**`, `src/features/orders/**`, `src/lib/whatsapp.ts` |
| D: Stock-in & operations | `feat/stockin` | `D:\client-project-2-D` | `src/features/items/**`, `src/features/admin/**`, `.github/**`, `scripts/**`, `public/icons/**` |

**Integrator (merge session)**: folder `D:\client-project-2` on `main`, run at every CHECKPOINT. Owns no feature code. Its job:
1. **Check each session:** its "Done when", that it stayed inside its owned paths (`git diff --name-only main...<branch>`), that its commits are pushed, and run its tests.
2. Give the user the **merge commands one branch at a time** (A → B → C → D). The user runs them.
3. **Resolve merge conflicts** in the conflicted files only (keep both sides of `docs/progress.md`), then run the full tests + type-check + build.
4. Give the user the **final 📌 commit and push commands**. **The user pushes.** The Integrator never runs git write commands either.
5. Small integration fixes only where a conflict or a broken test requires them; anything bigger goes back to the owning session or Main.
6. Log the result in `docs/progress.md`.

**The Integrator is the hub for all sessions:**
- Every session (Main and A–D) sends its finished-step reports and 📌 commit checkpoints to the **Integrator** with SendMessage (`to`: the Integrator's session id, which the user gives you), not to the planning session.
- The Integrator checks the work (scope, tests, conflicts), then gives the user the commit / merge / push commands. When the user says "committed", the Integrator tells the session to continue.
- Sessions A–D are **started by the Integrator**, so their reports come straight to it.

**Boundary rules:**
- Use other areas only through `src/ports/*` and `src/contracts/*`. Never import from another session's feature folder.
- Need a new table, function, port, shared component or package? **Stop.** Append a request under "Contract change requests" in `docs/progress.md` and tell the user. Main decides.
- `docs/progress.md` is the only shared file every session may edit, and only by **appending**.

## 5. 📌 Commit checkpoint protocol
Due when a task is finished and green, at the end of a stage or session, or after ~45 minutes without one.
1. Run tests and type-check for your folder, then `git status`.
2. Print:
```
📌 COMMIT CHECKPOINT — <what is finished, 1 line>
Tests: <command> → <result>
Folder: <absolute path of this worktree>
Branch: <branch>
Files:  <changed paths>
Run (from the repo root of that folder):
  git add <paths>
  git commit -m "<type(scope): message>"
  git push origin <branch>
Reply "committed" when done — I won't touch these files until then.
```
3. Wait for "committed" (or "skip", which gets noted in progress.md).

Never rewrite committed work without saying "this changes X from commit Y because…" and getting a yes.

## 6. Traps (stop and warn with ⚠️ before doing any of these)
- **T1** Reading or showing cost/profit in a worker screen, or loading cost into the page before ⓘ + PIN.
- **T2** Writing straight to a table instead of through a checked function; trusting user id, time or prices sent from the phone.
- **T3** Putting the service key or any secret in `src/`, `.env.example` or logs.
- **T4** `Access-Control-Allow-Origin: *`, inline scripts, or loosening the CSP.
- **T5** Caching shop data, costs or tokens in the PWA service worker or `localStorage` (the Supabase session is the only exception).
- **T6** Editing outside owned paths, or adding a package without a request.
- **T7** Adding demo or seed data to production, or testing against the production project.
- **T8** Animations or styles that can hide content (opacity 0 start states, transforms on page wrappers). Popups render through a portal.
- **T9** A new feature not in `docs/PLAN.md` (scope creep). Ask first.

Format:
```
⚠️ TRAP T<n> — <name>
Request: … · Risk: … · Instead: … · Proceed anyway? (yes / use alternative)
```

## 7. Design rules ("Counter Calm")
- Phone-first (360–414px), then tablet and desktop. **No logos, brand badges, gradients or decorative art.**
- Light tokens: background `#F7F7F5`, card `#FFFFFF`, ink `#16181D`, muted `#6B7280`, line `#E7E7E4`, **accent teal `#0F766E`**.
- Dark tokens: background `#0E1012`, card `#16191D`, accent `#2DD4BF`.
- Status colours only for meaning: green = in stock / paid, amber = low / due, red = out / overdue / udhar.
- Inter only; big numbers 28–34px with tabular figures; ₹ in Indian format.
- Touch targets ≥ 48px; numeric keypad for ₹ and qty; bottom tab bar; bottom sheets for forms; toasts with Undo.
- Costs show as `₹ ••••` with ⓘ. The owner header has a "Hide amounts" eye toggle.

## 8. Stack, commands, env names
- Commands (from the folder): `npm run dev` · `npm run build` · `npm run test` (Vitest) · `npx tsc -b`
- Test one area: `npx vitest run src/features/<area>`
- Browser env names: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DATA_MODE`
- Supabase secrets: `GMAIL_SENDER`, `GMAIL_APP_PASSWORD`, `APP_ORIGINS`
- GitHub secrets: `SUPABASE_DB_URL`, `BACKUP_AGE_RECIPIENT`, `SUPABASE_PING_URL`
- Hosting: Cloudflare Pages (free; `public/_headers` for security headers; SPA fallback to `index.html`) · Database: Supabase test project → production project at go-live.

## 8a. Look and code quality (user's explicit rule; binding for every session)
**The UI must not look "vibe coded"** (a generic AI-generated look):
- No gradients, glassmorphism, glowing shadows, emoji as icons, oversized heroes, decorative blobs, badge spam, or "rounded-everything with big shadows".
- It should look like a calm, professional shop tool: one spacing scale, one accent, hierarchy from type and spacing, aligned edges, consistent row heights.
- The same component looks the same everywhere.

**Write only the code that is needed:**
- The minimum clean code for the job. No speculative helpers, unused props, dead or commented-out code, or duplicate components. Reuse shared components.
- **Fix root causes with the smallest correct change.** Never pile on wrappers, overrides, `!important`, timeouts or workarounds to hide a symptom; they add lines and create new bugs. If a fix needs more than a few lines, stop and rethink the cause.
- Small, focused files with clear names; real types, no `any`.
- Before every checkpoint, re-read your diff and delete anything not required.

## 9. Code conventions
- Types from `src/contracts` cross every boundary; data only through `src/ports`.
- Money is a whole number of rupees (integer). Dates are ISO strings from the server.
- Business logic lives in pure functions (`src/lib/logic.ts`) with tests.
- Never log personal data or tokens. Keep comments rare and explain *why*.

## 10. Current stage
@docs/claude-progressive.md
