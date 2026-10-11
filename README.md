# Thesis Support Riga — Website + Thesis Audit MVP

This package contains the static marketing website and a server-side thesis audit backend. The marketing pages work as static HTML. The original Netlify backend remains for compatibility. The Cloudflare Pages build uses Cloudflare Pages Functions, Supabase private storage/rate limiting, and the Cloudflare Workers AI binding `AI` (no OpenAI API key required). See `CLOUDFLARE-MIGRATION.md` for the free-plan setup. Do not upgrade to Workers Paid; the free AI allowance is capped and requests fail after the limit.

## Files

- `index.html` — main website, pricing, portfolio, free checklist, about/scope, quote form and contact options.
- `audit.html` — thesis pre-submission audit page accepting PDF or DOCX up to 10 MB.
- `site-config.js` — public contact links only (email, WhatsApp, Telegram). Never place secrets here.
- `privacy.html` — privacy notice draft which must be completed/reviewed before publication.
- `thanks.html` — quote form confirmation page.
- `thesis-submission-checklist.pdf` — free 15-point checklist.
- `assets/` — portfolio excerpt images. Obtain written permission before public display.
- `netlify/functions/` — shared server logic and the legacy Netlify function adapters.
- `functions/api/` — Cloudflare Pages API routes for upload, audit and quote submission.
- `scripts/build-cloudflare.mjs`, `wrangler.jsonc`, `_routes.json` — Cloudflare Pages build/runtime configuration.
- `supabase/migrations/202610110001_create_quote_requests.sql` — private quote-request table migration (already applied to the connected Supabase project).
- `netlify/functions/claim-audit-slot.sql` — SQL to create the private rate-limit table/function.
- `package.json`, `netlify.toml` — backend dependencies and Netlify configuration.

## What the audit does

The report includes 12 checks: abstract/annotation, table of contents, introduction, aim/objectives/questions, conclusion/recommendations, major chapter numbering, reference list, figure numbering, table numbering, figure/table cross-references, heuristic citation/reference consistency + style notes, and document length screening. University profiles now include ISMA (2023), RAI (2018), RTU FCSITE (2024), and separate Turiba N134 profiles for Business/IT/Tourism, Health Care, Law, and other/unknown programmes. Requirements are based on the supplied documents. The audit displays style/page notes but cannot verify font, margins, line spacing or rendered layout from extracted text; ISMA's separate citation guide was not among the supplied files.

The AI reviews selected opening text plus a detected conclusion excerpt. It returns a provisional verdict, strengths, priority issues with brief evidence, a language note and possible defence questions. It must not be marketed as a plagiarism detector, AI-writing detector, reference verification service, grade predictor, or guarantee of university acceptance. The checks are heuristic and require manual verification.

## Cloudflare deployment (current target)

Follow [`CLOUDFLARE-MIGRATION.md`](CLOUDFLARE-MIGRATION.md) to connect this private GitHub repository to a **Pages** project (not a Worker/Workers Builds project) using the **Free** plan. Use `npm run build`, output directory `dist`, and production branch `main`. Verify the Workers AI binding is named `AI`; set the Supabase and Turnstile environment variables as encrypted Cloudflare production secrets where appropriate.

Do not upgrade to Workers Paid. The free Workers AI allocation is capped; after it is exhausted, the audit can return an error until the daily reset. The current Cloudflare connection can read the account but could not create the Pages project or update the Turnstile hostname list, so those steps still need to be done in the Cloudflare dashboard.

## Site configuration

`site-config.js` contains only public contact links and the public Cloudflare Turnstile site key. Never put API keys, Supabase server-side secret keys, rate-limit salts, or Turnstile secret keys in this file.

## Supabase project and private storage

- Project reference: `pnqnfqitwjshvchlhver`
- Project URL: `https://pnqnfqitwjshvchlhver.supabase.co`
- Private Storage bucket: `thesis-audits`, limited to 10 MB per file and PDF/DOCX MIME types.
- The `claim_audit_slot` function and rate-limit table already exist with RLS enabled.
- The private `public.quote_requests` table has been created with RLS enabled and no public/anon/authenticated table permissions. It stores quote requests for the site owner to review in Supabase Table Editor; email notifications are not configured.

The browser sends files directly to short-lived Supabase Storage upload URLs, so the 10 MB file does not pass through a Pages Function request body. Do not make this bucket public.

## Cloudflare production environment

Configure the required settings in **Workers & Pages → thesis-support-riga → Settings → Variables and Secrets**. Refer to `CLOUDFLARE-MIGRATION.md` for the precise variable list and hostname setup. The current Cloudflare path uses Workers AI, not OpenAI; do not set or purchase an OpenAI API key for this route.

The server-side settings must include the Supabase URL, project publishable key, Supabase secret/service-role key, `AUDIT_RATE_SALT`, and `TURNSTILE_SECRET_KEY`. Keep secret values encrypted and never commit them. The project requires the Pages hostname to be included in the existing Turnstile widget's Hostname Management settings.

## Legacy Netlify deployment only

The original Netlify backend remains in `netlify/functions/` temporarily for compatibility. These instructions apply only if you are still running the old Netlify host, not to the Cloudflare deployment. The legacy Netlify route may use `OPENAI_API_KEY`; Cloudflare uses the `AI` binding instead.

Do not delete the legacy Netlify site until the Pages site has passed the test checklist in `CLOUDFLARE-MIGRATION.md`. Test the homepage, privacy page, checklist download, Turnstile, PDF and DOCX audit, successful AI report, invalid/oversized uploads, file deletion, and quote submission before moving a custom domain.

## Privacy, cost and security before launch

- Complete `privacy.html` with the real controller/business name and the owner's actual quote-enquiry retention/legal-record policy. Get local privacy advice if needed.
- The audit sends selected excerpts, not the entire uploaded file, to Workers AI. Cloudflare states Workers AI inputs/outputs are not used for training or service improvement by default; infrastructure providers may still have operational/security logs.
- Uploaded files older than 24 hours and rate-limit/quote records older than 90 days are eligible for **opportunistic** cleanup during subsequent API requests, not on a guaranteed daily schedule.
- Ask users to remove identifiers and sensitive participant data, and not to upload material they lack permission to share.
- The audit result is guidance only, not an official university decision. Do not describe the tool as a plagiarism detector, AI-writing detector, reference verification service, grade predictor, or guarantee of university acceptance.
- Keep all deployment services on free plans. Verify the limits in the official [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) and [Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/) documentation before launch.

## Academic integrity boundaries

The service is for document checks, formatting, proofreading, feedback on student-written material, research-method guidance and analysis of genuine data. Students remain responsible for their research and submitted work. Do not offer ghostwriting, fabricated sources/data, or promises of a grade or supervisor approval.

## Test syntax

With Node.js 20+ installed, run `npm install` followed by `npm run check`. The browser audit UI needs a deployed, configured backend to execute; opening `audit.html` directly from disk will not run a live audit.
