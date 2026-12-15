# deploy.md: putting the app online (Cloudflare Pages, connected to GitHub)

Cloudflare Pages watches only the **`release`** branch of the private GitHub repo. Pushing `main` deploys nothing; a deploy happens only when the user pushes `release` at a milestone (end of a stage, a demo, go-live).
Always from `D:\client-project-2` on branch `main`, after the Integrator has merged the milestone.

## Once (first deploy)
1. Cloudflare account with **2FA** on (dash.cloudflare.com → profile → Authentication). Free plan; no payment method is needed or added.
2. Create the `release` branch on GitHub from the current `main`:
   ```powershell
   git push origin main:release
   ```
3. dash.cloudflare.com → **Workers & Pages → Create** → the **Pages** tab → **Connect to Git** → **Get started**. (Not the Workers tab or "Import a repository" there: that makes a Worker with an account-name `workers.dev` link.)
4. Connect GitHub; in GitHub's screen choose **Only select repositories** → the ShelfLekha repo → Install & Authorize. Select the repo → **Begin setup**.
5. Settings:
   - Project name `shelflekha` → link `https://shelflekha.pages.dev`;
   - **Production branch: `release`**;
   - Framework preset **None**, build command `npm run build`, output directory `dist`, root `/`;
   - Environment variables (Production):
     - `NODE_VERSION` = `22`;
     - `VITE_DATA_MODE` = `mock` (until CHECKPOINT 2; later `supabase` plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, which are public values).
6. **Save and Deploy.** Then project → **Settings → Builds → Branch control**: Automatic deployments on for production only; **Preview branches: None**. Pushes to `main` or any other branch never build.

## Every milestone deploy
```powershell
cd D:\client-project-2
```
```powershell
npm run test
```
```powershell
git push origin main
```
```powershell
git push origin main:release
```
- Cloudflare builds `release` and publishes it to `https://shelflekha.pages.dev` in about a minute (dashboard → shelflekha → Deployments).
- `public/_headers` (CSP and security headers) goes up with the build. Its `connect-src` must name the Supabase project the build talks to.
- Check after each deploy: the site opens, logs in, and securityheaders.com gives A or better.
- To go back: dashboard → shelflekha → Deployments → an older one → **Rollback**.
