# email-setup.md: owner login codes by email (do at go-live)

The code is already built. The database makes and stores (hashed) a 9-character code; `supabase/functions/send-code` emails it through Gmail SMTP; `verify_login_code` checks it. `supabase/functions/manage-worker` uses the same codes for "Add worker".
Until this is set up, the owner can't pass the email-code step and workers can't be added from the app.
Do it once on the **real (production) project** after the app is built (it can also be done on the test project to try it first).

## 1. A sending Gmail (not the owner's personal one)
1. Create a new Google account, e.g. `shelflekha.codes@gmail.com`.
2. Turn on **2-Step Verification**: myaccount.google.com → Security → 2-Step Verification.
3. Create an **App Password**: myaccount.google.com/apppasswords → name it `ShelfLekha` → Create. Copy the 16 letters. Never paste them in chat, git or `.env`.

## 2. Secrets in Supabase (dashboard, not the command line, so the password never lands in shell history)
Project → **Edge Functions → Secrets** (or Project Settings → Edge Functions → Secrets) → add, then Save:

| Name | Value |
|---|---|
| `GMAIL_SENDER` | the sending Gmail address |
| `GMAIL_APP_PASSWORD` | the 16 letters, **no spaces** |
| `APP_ORIGINS` | the app's address(es), comma-separated, e.g. `https://shelflekha.pages.dev` (plus a custom domain if any; add `http://localhost:5173` only on the test project) |

## 3. The owner's account and Gmail
1. Authentication → Users → **Add user** → email `<owner login name>@shelflekha.invalid`, a strong password (≥ 10 characters), **Auto Confirm** ✔.
2. Main runs `supabase/setup-owner.sql` with the owner's login name, name and **personal Gmail** (where codes arrive). That Gmail must have **Google 2-Step Verification on**, because it becomes the key to the owner's account.

## 4. Deploy the two functions (from `D:\client-project-2`)
```powershell
npx -y supabase@3.3.0 login
```
(Approve in the browser once; the token stays on this PC.) Then Main runs, with the project's ref (the `xxxx` in `https://xxxx.supabase.co`):
```powershell
npx -y supabase@3.3.0 functions deploy send-code --project-ref <ref> --use-api
npx -y supabase@3.3.0 functions deploy manage-worker --project-ref <ref> --use-api
```
`_shared/` is bundled automatically. JWT verification stays on (the default).

## 5. Test (all must pass before handing over)
1. **CORS:** a request with an `Origin` that isn't in `APP_ORIGINS` gets 403 and no `Access-Control-Allow-Origin`; the app's own origin gets its exact origin back (never `*`).
2. **Login on a new device:** owner name + password → "Check your email" → the code arrives within a minute at the owner's Gmail. It names the device and time → enter it → Analytics opens.
3. **Rules:** a wrong code is refused; 5 wrong tries cancel it; "Send a new code" within 60 seconds says wait; a code older than 10 minutes fails; a used code fails; more than 5 codes in an hour are refused.
4. **Stays verified:** close and reopen the app → no code asked. More → Devices → "Log out all other devices", or log out → the next login asks for a code again.
5. **Cost PIN:** set / change / forgot each ask for an emailed code.
6. **Add worker:** More → Workers → Add worker asks for a code → the worker can log in; Reset password ends the worker's sessions.
7. **Activity log** shows the logins, the wrong codes and the PIN changes.

## If something fails
- `535 … Username and Password not accepted`: wrong App Password, or it was pasted with spaces. Make a new one.
- Gmail blocks the sign-in or the mail lands in spam: check the sending account's security alerts. The fallback is Resend; only `send-code/index.ts` changes.
- "The owner email is not set up yet": run step 3.2.
- CORS error in the browser: the site's exact address (scheme + host, no trailing slash) is missing from `APP_ORIGINS`.
