# Public form security: Cloudflare Turnstile

This change routes every public enquiry form through the Supabase Edge Function `submit-public-form`. It verifies the Turnstile token with Cloudflare Siteverify, checks the request origin and trusted client IP, validates and normalizes form fields, applies an atomic per-IP rate limit and short duplicate window, then inserts with the server-only Supabase service-role key.

Covered forms:

- Contact message (`contact_messages`)
- Reserve My Free Session (`session_bookings`, `main_booking`)
- Music Room / UMR (`session_bookings`, `umr`)
- Music Meditation individual (`session_bookings`, `mm_individual`)
- Music Meditation corporate (`corporate_bookings`)
- Events city request (`city_requests`)

Instrument category cards continue to use the main Booking form. Admin sign-in is not protected by this public-form widget; authenticated Admin reads, status changes, and deletes are preserved by the final RLS migration.

## Configuration

Create a Cloudflare Turnstile widget for the real website hostnames. Use a Managed widget and the public site key for the frontend. The widget's server action is `public_form`.

Set these values in the appropriate hosting environment. The Edge Function uses Supabase's managed `cf-connecting-ip` header for rate limits and fails closed if it is absent; it deliberately ignores caller-controlled `x-forwarded-for` and `x-real-ip` values. For a self-hosted Supabase deployment, configure the trusted ingress to replace a client-IP header before using this function. Supabase documents the platform-provided header [here](https://supabase.com/docs/guides/database/debugging-performance).

| Variable | Where | Value |
| --- | --- | --- |
| `REACT_APP_TURNSTILE_SITE_KEY` | Frontend build environment (for example, Vercel project environment variables) | Cloudflare's **site key**. Public; never put the secret key here. |
| `TURNSTILE_SECRET_KEY` | Supabase Edge Function secrets | Cloudflare's **secret key**. Server-only. |
| `TURNSTILE_ALLOWED_HOSTNAMES` | Supabase Edge Function secrets | Comma-separated hostnames exactly as Cloudflare reports them, without `https://` or a trailing slash. |
| `PUBLIC_FORM_ALLOWED_ORIGINS` | Supabase Edge Function secrets | Comma-separated exact browser origins, including scheme, with no trailing slash; e.g. `https://example.com,https://www.example.com`. |
| `FORM_RATE_LIMIT_HASH_SECRET` | Supabase Edge Function secrets | A fresh random value at least 32 characters long (use 64 hex characters / 32 random bytes). Keep it independent from the Turnstile secret. |

Add `http://localhost:3000` to the origin list only when local development needs to call the function. Add a hostname to the Turnstile allowlist only if that host is intentionally serving the frontend. Do not use `*` for either allowlist.

Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to its hosted Edge Function runtime. The function uses the latter only on the server. Never add that key to a frontend `.env` file, Vercel frontend variables, or committed source.

## Safe deployment order

**Do not apply the second migration until both the function and the new frontend are deployed and submissions have been checked.** It removes direct browser-role inserts so the Edge Function becomes the only supported public insert path.

1. **Prepare Turnstile and secrets.** In Cloudflare, create the widget and copy its site key and secret key. In Supabase Dashboard, add the four function secrets above under the project's Edge Function secrets. Use the actual production hostnames/origins, not the example values in this document.
2. **Apply the rate-limit migration only.** Apply `supabase/migrations/20260910000100_public_form_rate_limits.sql` first using the Supabase Dashboard SQL Editor (or an equivalent staged migration workflow). If pasting the file into SQL Editor, open a new query, click in the editor, press **Ctrl+A → Delete first**, paste that one file's contents, and click **Run**. This creates the rate-limit storage that browser roles cannot access and its atomic RPC; it does not lock down the enquiry tables.
3. **Deploy the Edge Function.** From the repository root, run `supabase functions deploy submit-public-form --project-ref <project-ref>`. The checked-in `supabase/config.toml` sets `verify_jwt = false` for this public endpoint; Turnstile, origin validation, server-side validation, and rate limits are enforced by the function. If deploying/configuring it in the Dashboard instead, turn off **Verify JWT** for this function.
4. **Deploy the frontend with its site key.** Set `REACT_APP_TURNSTILE_SITE_KEY` in the frontend hosting provider's build environment and redeploy the frontend. Do not set the Turnstile secret or Supabase service-role key in the frontend.
5. **Verify before lockdown.** Test a successful submission on each public form and confirm each row appears in the Admin dashboard. Check the Admin sign-in, read, status-update, and delete workflow with a test row. Use Cloudflare's [documented test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/) in a staging setup for simulated token failures; do not replace production secrets with test keys.
6. **Apply the direct-insert lockdown last.** Only after steps 1–5 pass, apply `supabase/migrations/20260910000200_require_edge_function_for_forms.sql` from the SQL Editor. If pasting it, use a new query and **Ctrl+A → Delete first** before pasting this second file. Confirm that the Admin still works and all public submissions continue through the function.

If using `supabase db push`, review which pending migrations it will apply first. It must not apply the lockdown migration before the new frontend and Edge Function are live and verified. Both migrations are idempotent, but the deployment order is still important.

## Verification checklist

Automated Edge Function tests use mocked Cloudflare/Supabase responses and cover all six form routes, valid tokens, missing/invalid/expired/reused tokens, wrong hostname/action, honeypot discard, invalid fields, origin checks, duplicate requests, rate limits, oversized requests, and fail-closed behavior when Supabase's trusted client-IP header is absent.

Run from the repository root:

```sh
npx --yes deno test --allow-env --allow-net supabase/functions/submit-public-form/index.test.ts
npx --yes deno check supabase/functions/submit-public-form/index.ts supabase/functions/submit-public-form/index.test.ts
npx --yes deno lint supabase/functions/submit-public-form/index.ts supabase/functions/submit-public-form/index.test.ts
```

Run the frontend production build from `frontend`:

```sh
npm run build
```

After deployment, also perform browser checks on desktop and a narrow mobile viewport (for example, 375 px wide): submit each form with valid data, confirm success messages and Admin rows, confirm the Turnstile UI fits without horizontal overflow, and verify missing/failed/expired/reused tokens never create rows. A duplicate identical submission within 60 seconds should be rejected; the sixth submission from one IP to the same form in a 10-minute window should be rate-limited. Admin access should be tested again after the lockdown migration.

The local build and mocked function tests do not replace live Cloudflare, database-migration, or desktop/mobile browser verification.
