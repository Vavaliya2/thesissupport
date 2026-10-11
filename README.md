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

## Important deployment note

**A static drag-and-drop deploy does not deploy Netlify Functions or install npm dependencies.** Use a Git-connected Netlify site or deploy through the Netlify CLI so functions and dependencies are built. Review the current Netlify documentation for your account before launch.

## Contact settings already added

`site-config.js` is configured with the supplied email `wallywest712@gmail.com` and WhatsApp number `37126439993`. Telegram stays hidden until a public username is supplied. The direct WhatsApp and email links are public information and are not secrets.

A Cloudflare Turnstile widget is configured for the production domain. Keep its public site key in `site-config.js` and the corresponding secret only in Netlify environment variables. Never put the Turnstile secret in this file.

## Configure the audit backend

### 1. Supabase project and private storage (created)

The project has already been created in the Stockholm/EU region.

- Project reference and URL: retrieve these from Supabase Dashboard → Project Settings → API; configure the URL in Netlify as `SUPABASE_URL`.
- Private Storage bucket: `thesis-audits`
- Bucket limit: 10 MB per file
- Allowed MIME types: `application/pdf` and `application/vnd.openxmlformats-officedocument.wordprocessingml.document`
- Rate-limit table and `claim_audit_slot` database function: created and RLS-enabled

The bucket is private. The audit sends files directly to signed Storage upload URLs, so the 10 MB file does not pass through a Netlify function request body. Do not make this bucket public. Review the project's global storage limit against the current plan before launch.

### 2. Add rate limiting and anti-abuse verification

The rate-limit SQL migration has already been applied in Supabase. The application fails closed if it cannot verify the rate limit. The current limits are 6 signed-upload preparations and 3 completed-audit attempts per day per client connection, using an HMAC hash rather than storing the raw IP address. The scheduled cleanup removes old rate-limit hashes after 90 days.

Create a Cloudflare Turnstile widget restricted to the deployment domain(s). Add its public site key to `site-config.js` as `turnstileSiteKey`. Add the corresponding **secret key** as a Netlify environment variable; it must never be placed in public website files. The signed-upload endpoint verifies the one-time Turnstile token server-side before creating an upload URL.

### 3. Add Netlify environment variables

Set the following under the Netlify site's environment variables (never commit these into files):

- `THESIS_AUDIT_DISABLED` = `true` only when you intentionally want to pause the audit service (optional; unset or `false` allows the service to run once all required credentials are configured)
- `OPENAI_API_KEY` = your server-side API key
- `OPENAI_MODEL` = `gpt-5.4-mini` (optional; can be changed to a currently supported model)
- `SUPABASE_URL` = the project URL copied from Supabase Dashboard → Project Settings → API (set in Netlify only; do not put concrete environment values in this README)
- `SUPABASE_ANON_KEY` = the project's publishable key from Supabase Dashboard → Project Settings → API Keys (configure in Netlify; omit the concrete value from repository documentation)
- `SUPABASE_SECRET_KEY` = the project's server-side secret API key (`sb_secret_...`) from Supabase Dashboard → Project Settings → API Keys. This is the preferred setting. Alternatively, `SUPABASE_SERVICE_ROLE_KEY` may contain the legacy service_role JWT. Never use a publishable (`sb_publishable_...`) key for either server-side variable, and never put a secret in `site-config.js`, HTML, a public repository, or ChatGPT.
- `SUPABASE_BUCKET` = `thesis-audits` (optional if using the default)
- `AUDIT_RATE_SALT` = a long random secret used only to hash rate-limit identifiers
- `TURNSTILE_SECRET_KEY` = the Turnstile secret key corresponding to the public site key in `site-config.js`

### 4. Deploy through Git or Netlify CLI

1. Put the extracted site folder contents in a private Git repository you control, then connect that repository to Netlify; alternatively install/use the Netlify CLI and deploy from this folder.
2. Confirm Netlify builds the functions from `netlify/functions/` and installs the `package.json` dependencies.
3. Test with a small PDF and DOCX, an invalid file type, a file just over 10 MB, an image-only/scanned PDF, an empty-text file, and a simulated AI-provider error.
4. Confirm the file disappears from the private Supabase bucket after successful and failed audits, and that the scheduled cleanup function is listed and active.
5. Confirm rate limits work from the deployed site and that secret values never appear in browser source or logs.
6. The service activates automatically when all required server-side credentials are present and `THESIS_AUDIT_DISABLED` is not `true`. Test successful and failed uploads, deletion, and rate limits before advertising the tool. If setup is incomplete, the upload endpoint reports the names of missing environment variables (never their values).

## Privacy, cost and security before launch

- Complete `privacy.html` with the real controller/business name, contact email, enquiry retention period, date and current provider details; get local legal/privacy advice if needed.
- The audit sends selected excerpts, not the entire document, to the configured AI API. The OpenAI API is not used for model training by default, but provider safety/abuse-monitoring retention may apply (default documentation describes up to 30 days). Do not promise full third-party deletion immediately.
- The upload is intended to be deleted after processing; abandoned uploads are handled by a daily cleanup task once they are older than 24 hours (so an interrupted upload may remain for roughly 24–48 hours). Verify this in the live storage bucket.
- Consider theses confidential. Ask users to remove identifiers and sensitive participant data, and not to upload material they lack permission to share.
- The audit result/report is not intentionally persisted by this app, but hosting and AI providers may have operational logs. The report is guidance only, not an official university decision.
- Do not promote the public audit until Cloudflare Turnstile (or an equivalent server-verified anti-bot control) is configured. Daily IP-based rate limits are an extra layer, not a replacement for bot mitigation. Set budget alerts and API usage limits with the AI provider.
- Check the latest API model/pricing and provider data controls before production use.

## Academic integrity boundaries

The service is for document checks, formatting, proofreading, feedback on student-written material, research-method guidance and analysis of genuine data. Students remain responsible for their research and submitted work. Do not offer ghostwriting, fabricated sources/data, or promises of a grade or supervisor approval.

## Test syntax

With Node.js 20+ installed, run `npm install` followed by `npm run check`. The browser audit UI needs a deployed, configured backend to execute; opening `audit.html` directly from disk will not run a live audit.
