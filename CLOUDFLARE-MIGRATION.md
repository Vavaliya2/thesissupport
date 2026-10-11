# Cloudflare migration — free plan only

This repo is prepared for Cloudflare Pages, but the Cloudflare Pages project still has to be created in the dashboard. I checked the connected account: it currently has **no Pages projects** and it has a failed Worker script named `thesis-support-riga`. The build log shows the repository was wired to **Workers Builds** with the default `npx wrangler deploy` command, which is the wrong product type for this Pages site. Do not keep retrying that Worker deployment. Create a separate **Pages** project using the steps below. The API connection could not create it automatically. Do not delete the Netlify site until Cloudflare Pages passes the smoke tests.

## 1. Create the Pages project

1. Sign in at https://dash.cloudflare.com/ and open **Workers & Pages**.
2. Choose **Create application → Pages → Connect to Git**. Make sure you select **Pages**, not **Workers**. The log phrase `Executing user deploy command: npx wrangler deploy` means the repo was sent through the Workers Builds workflow.
3. Authorize/install the **Cloudflare Workers and Pages** GitHub App for the private repository `Vavaliya2/thesissupport`.
4. Select branch `main`.
5. Project name: `thesis-support-riga-pages`.
6. Build command: `npm run build`.
7. Build output directory: `dist`.
8. Root directory: leave blank (the repository root is the website root).
9. Leave the deploy command field out of Pages setup; Pages Git integration handles the deployment. Do **not** set `npx wrangler deploy` or try to use the old Worker Build settings.
10. Keep the account on the **Free** plan. Do not subscribe to Workers Paid.

The build copies only the public HTML, assets, and checklist into `dist/`; private backend files stay outside the published asset directory. `_routes.json` limits Functions invocations to `/api/*` so ordinary static-page visits use the free static-asset path.

## 2. Configure runtime binding and secrets

The committed `wrangler.jsonc` declares a Workers AI binding named `AI`. After the first deployment, open **Workers & Pages → thesis-support-riga-pages → Settings → Bindings** and verify that a **Workers AI** binding named `AI` exists. Add it if it was not created from Wrangler configuration, then redeploy.

Open **Settings → Variables and Secrets** for the production environment and configure these values:

| Variable | Value / source | Type |
| --- | --- | --- |
| `SUPABASE_URL` | `https://pnqnfqitwjshvchlhver.supabase.co` | Plain text |
| `SUPABASE_ANON_KEY` | The Supabase **publishable** key (`sb_publishable_…`) from Project Settings → API Keys | Plain text |
| `SUPABASE_SECRET_KEY` | The Supabase server-side secret key from Project Settings → API Keys; if the current project only uses a legacy service-role key, use `SUPABASE_SERVICE_ROLE_KEY` instead | Encrypted secret |
| `AUDIT_RATE_SALT` | Copy the existing value from the old Netlify function environment | Encrypted secret |
| `TURNSTILE_SECRET_KEY` | The secret for the existing Cloudflare Turnstile widget, currently named `thesissupport.netlify.app (Spin)` | Encrypted secret |
| `SUPABASE_BUCKET` | `thesis-audits` | Plain text, optional |

Use the existing values in Netlify's environment settings for the secret key, rate salt, and Turnstile secret. **Never paste secrets into GitHub source, `site-config.js`, this guide, or chat.** Do not set `OPENAI_API_KEY`; the Cloudflare path uses Workers AI. Variables/secrets must be set for **Functions / production**, not only build-time.

## 3. Add the Pages hostname to Turnstile

Cloudflare Turnstile only accepts hostnames configured on the widget. Open **Turnstile → thesissupport.netlify.app (Spin) → Settings → Hostname Management** and add:

```text
thesis-support-riga-pages.pages.dev
```

If you chose a different Pages project name, add that exact `<project-name>.pages.dev` hostname instead. Keep `thesissupport.netlify.app` on the list until the old site is no longer used. The public site key remains in `site-config.js`; the secret key belongs only in Cloudflare's encrypted secret settings.

## 4. Supabase quote-request table

The migration `supabase/migrations/202610110001_create_quote_requests.sql` has been applied to the linked Supabase project. It creates a private `public.quote_requests` table with RLS enabled and no public/anon/authenticated table permissions. The Cloudflare quote endpoint inserts records using the server-side Supabase secret key. Quote enquiries are available for the owner to review in the Supabase Table Editor. Email notifications are **not** configured by this version.

## 5. Test before switching the domain

1. Open `https://thesis-support-riga.pages.dev/` and check the home page, images, privacy page and checklist download.
2. Open `/audit.html`; verify Turnstile passes using the Pages hostname.
3. Try a small text-based PDF and a DOCX under 10 MB. Confirm the report includes mechanical checks and the AI review.
4. Submit a clearly marked test quote request and verify it appears in `public.quote_requests` in Supabase.
5. Confirm invalid/oversized uploads fail with a readable error and that the uploaded object is removed after a completed audit.
6. Only after all of those pass should you consider connecting a custom domain or retiring Netlify.

## Free-tier limits

- Cloudflare Pages static asset requests are unlimited on Free.
- Pages Function requests count against the Workers Free daily limit (currently 100,000/day).
- Workers AI provides 10,000 Neurons/day at no charge. When the allowance is exhausted, requests fail until the daily reset. Do not select Workers Paid, enable auto-upgrades, or enter payment details if the requirement is to spend nothing.
- Supabase has its own free-plan limits, storage limits and project pausing/usage rules.

Check current terms before public launch:
- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://developers.cloudflare.com/pages/functions/pricing/
- https://developers.cloudflare.com/workers-ai/platform/data-usage/

## Important

The connected Cloudflare API connection cannot create Pages projects or edit the Turnstile hostname list, so those two dashboard actions are manual. The failed Worker Build named `thesis-support-riga` is not the Pages site; leave it alone for now. The existing Netlify site remains in place and should not be deleted until Cloudflare Pages deployment and the test checklist above succeed.
