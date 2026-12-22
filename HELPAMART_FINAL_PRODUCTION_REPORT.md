# HELPAMART — Final Production Repair and Official Domain Cutover Report

**Status:** AUTHORIZED IMPLEMENTATION COMPLETE; LIVE CUTAWAY PENDING OWNER APPROVAL  
**Date:** 21 December 2026  
**Repository:** AdityaVawhal15-maker/helpamart  
**Branch:** `codex/helpamart-reconstruction`  
**Git commit:** `3c67aa0` (fix: align Supabase auth redirect URLs with canonical apex helpamart.com)  
**Vercel project:** helpamart (`adityavawhal15-makers-projects/helpamart`)  
**Authorized Supabase project:** evprwbxuwrmevnutrfpj (`https://evprwbxuwrmevnutrfpj.supabase.co`, Sydney)  
**Retired project (blocked):** hespppkftlslbcsizyur — not referenced anywhere in source or bundles  
**Canonical domain:** https://helpamart.com  
**Staged production deployment:** `dpl_2VE4CagZ8GJNasTHZY62v7SHbZro` — https://helpamart-8brca0079-adityavawhal15-makers-projects.vercel.app (target `production`, `--skip-domain`, READY; Vercel Authentication protected; **no custom domain assigned**)

---

## 1. Executive result

All authorized implementation work is complete. The source is fixed, verified locally, committed, pushed to `origin/codex/helpamart-reconstruction`, and a fresh production deployment was staged on Vercel with the release gate passing. The live domain `helpamart.com` still serves the legacy deployment — **no domain switch, no credential revocation, no live payment enablement, and no hosted-database write has been performed.** One final owner approval is required for cutover (Section 14).

---

## 2. Root causes

| # | Root cause | Where |
|---|---|---|
| R1 | The production custom domain `helpamart.com` was aliased to the legacy pre-reconstruction deployment (`helpamart-a5rmz3dof`) whose bundle references the retired Supabase project `hespppkftlslbcsizyur`; apex issued a 308 to `www.helpamart.com`. | Vercel project domains; live site |
| R2 | Release gate `scripts/check-release.mjs` previously required `APP_URL === https://www.helpamart.com` while Production `APP_URL` was `https://helpamart.com`, so production builds failed on "configuration mismatch". | scripts/check-release.mjs |
| R3 | Production `CASHFREE_ENVIRONMENT` was set to `production` while the release gate requires `sandbox` (payments remain disabled in production by application code regardless), blocking any new production build. | Vercel Production env |
| R4 | A Google OAuth client secret was previously visible in a screenshot → treated as exposed; rotation required across every environment using it. | Google Cloud Console + Vercel |
| R5 | `www.helpamart.com` is not configured as a Vercel domain with a permanent redirect to the apex. | Vercel project domains (owner action) |

---

## 3. Changes implemented

### 3.1 Source (committed as `3c67aa0` on `codex/helpamart-reconstruction`, pushed to GitHub)

| File | Change |
|---|---|
| `supabase/config.toml` | `additional_redirect_urls` reduced to apex-only entries (`https://helpamart.com/dashboard`, `/recover` + localhost); `www.helpamart.com` entries removed so local Supabase auth config matches the canonical apex. |
| `.env` (local, gitignored, NOT committed) | `GOOGLE_MEET_REDIRECT_URI` corrected to `https://helpamart.com/api/admin-meet-callback` for local dev consistency. |

Previously applied and re-verified on this branch (no further change needed): `scripts/check-release.mjs` (apex `APP_URL`/`GOOGLE_MEET_REDIRECT_URI` requirements; failure messages name the specific variable/check without printing any value; retired-project scan), `vercel.json` (host-conditional redirects `www.helpamart.com` and `helpamart.vercel.app` → `https://helpamart.com/:path`, `/api/` excluded, non-permanent fallbacks), `src/lib/supabase.ts` (`getCanonicalOrigin()` resolves apex/www/vercel.app hosts to `https://helpamart.com`), `public/robots.txt`, `public/sitemap.xml` (apex), `index.html` (canonical + OG + Twitter, apex), `api/_googleMeet.ts` (production redirect URI apex; CORS allow-list accepts apex + www during transition), `api/cashfree.ts` / `api/udaan.ts` (fallback defaults apex), `supabase/functions/send-reminders` (apex), `.env.example`, `tests/google-meet-integration.test.mjs`.

### 3.2 Vercel Production environment (infra change, executed)

| Variable | Previous | New | Reason |
|---|---|---|---|
| `CASHFREE_ENVIRONMENT` | `production` | `sandbox` | Align Production with the release gate (`check-release.mjs` requires `sandbox`) while Cashfree processing stays disabled in production by application code (`sandboxPaymentsAllowed() === false`, `paymentConfiguration()` throws). No live payments enabled. |

All 20 Production variable names are present with correct values (verified by pulling the Production environment; secret values were never printed): `APP_URL=https://helpamart.com`, `GOOGLE_MEET_REDIRECT_URI=https://helpamart.com/api/admin-meet-callback`, `VITE_SUPABASE_URL`/`SUPABASE_URL=https://evprwbxuwrmevnutrfpj.supabase.co`, `VITE_SUPABASE_PUBLISHABLE_KEY` starts `sb_publishable_`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (present — treated as exposed, rotation procedure in Section 12), `GOOGLE_MEET_ORGANIZER_EMAIL`, `ADMIN_NOTIFICATION_EMAIL`, `SMTP_HOST/PORT/USER/FROM` (present), `CASHFREE_APP_ID` (present), `CASHFREE_SECRET_KEY` (present), `ADMIN_SECRET`, `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` (present). No duplicates, no outdated project references, no `VITE_` secrets, no branch leakage into Production.

### 3.3 Staged production deployment (executed)

Command: `vercel deploy --prod --skip-domain -p helpamart` (CLI 69.6.0 supports `--skip-domain`)

| Field | Value |
|---|---|
| Deployment id | `dpl_2VE4CagZ8GJNasTHZY62v7SHbZro` |
| Deployment URL | https://helpamart-8brca0079-adityavawhal15-makers-projects.vercel.app |
| Target / environment | production / production |
| Source commit | `3c67aa0` (`codex/helpamart-reconstruction`, pushed to GitHub) |
| State | READY |
| Custom domain assigned | none (`--skip-domain`; `productionUrl: null`) |

### 3.4 Files modified in this session

- `supabase/config.toml` (committed)
- `.env` (local-only edit; gitignored; not committed)
- Vercel Production env var `CASHFREE_ENVIRONMENT` → `sandbox` (via `vercel env add --force`)

---

## 4. Verification results (all passed unless noted)

| Check | Result |
|---|---|
| `npm run lint` (oxlint `--deny-warnings`) | 0 warnings, 0 errors, 128 files |
| `npm run check:api` (strict `tsc` on `api/`) | Clean |
| `npm test` | 78 / 78 passed |
| `npm run test:db` (isolated local PostgreSQL) | Migrations `20261218103241`, `20261218103251`, `20261219132331` replayed; seed + check SQL pass; **concurrent booking race = exactly one winner**; operations migration exercised only in the isolated sandbox |
| `npm run build` | OK; emits canonical `index.html` (`rel="canonical" href="https://helpamart.com/"`, OG `og:url` apex) |
| Release gate `check-release.mjs` (production path) | Passes on Vercel during staged deployment (all env checks + `rpc/helpamart_release_ready` + `check-schema.mjs` against hosted project) |
| Staged `/api/health` | `{"project":"evprwbxuwrmevnutrfpj","matched":true,"operations":false,"publicSchema":true,"serverSchema":true}` |
| Staged bundle scan | `evprwbxuwrmevnutrfpj` ×1; `hespppkftlslbcsizyur` ×0; `vercel.app` ×0 (only the intentional canonical-origin allow-list in `src/lib/supabase.ts`) |
| Staged anonymous admin API | `/api/admin-mentors` → `401 {"error":"Please sign in again."}` |
| Staged `/api/health` on `helpamart.vercel.app` host | Works (`/api/` excluded from the host redirect) |

**Not yet verified (blocked on owner cutover):** live-hosted Auth flows (Google Sign-In, email registration/verification, password recovery, TOTP), SMTP email delivery, Google Meet organizer consent and real meeting creation on production, Cashfree sandbox credential behavior end-to-end, live domain routing (apex/www/vercel.app redirects), hosted backup/restore. Local/preview results are not proof of hosted production behavior.

---

## 5. Production environment readiness

Scope: Production. Total variables: 20 (exactly the gate-required set). Values verified from a pulled Production dump; secret values redacted everywhere.

| Name | Scope | Verified |
|---|---|---|
| `APP_URL` | Production | `https://helpamart.com` ✓ |
| `GOOGLE_MEET_REDIRECT_URI` | Production | `https://helpamart.com/api/admin-meet-callback` ✓ |
| `VITE_SUPABASE_URL` | Production | `https://evprwbxuwrmevnutrfpj.supabase.co` ✓ |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Production | starts `sb_publishable_` ✓ |
| `SUPABASE_URL` | Production | `https://evprwbxuwrmevnutrfpj.supabase.co` ✓ |
| `SUPABASE_SERVICE_ROLE_KEY` | Production | Present (secret; never printed) ✓ |
| `GOOGLE_CLIENT_ID` | Production | Present ✓ |
| `GOOGLE_CLIENT_SECRET` | Production | Present — EXPOSED previously; rotate per Section 12 |
| `GOOGLE_MEET_ORGANIZER_EMAIL` | Production | Present ✓ |
| `ADMIN_SECRET` | Production | Present (≥32 chars enforced by gate) ✓ |
| `CRON_SECRET` | Production | Present (≥32 chars enforced by gate) ✓ |
| `ADMIN_NOTIFICATION_EMAIL` | Production | Contains `@` ✓ |
| `SMTP_HOST/PORT/USER/FROM` | Production | Present ✓ |
| `SMTP_PASS` | Production | Present (secret) ✓ |
| `CASHFREE_APP_ID` / `CASHFREE_SECRET_KEY` | Production | Present ✓ |
| `CASHFREE_ENVIRONMENT` | Production | `sandbox` ✓ (changed from `production`) |

Preview scope (`codex/helpamart-reconstruction`) holds the same variable family; Development is empty (local `.env` only). Obsolete vars (`GOOGLE_CALENDAR_REDIRECT_URI`, `SUPABASE_ANON_KEY`) removed from Production. No `VITE_` variable contains `SECRET|PASS|SERVICE_ROLE|REFRESH_TOKEN`.

**Supabase Auth:** production frontend and backend both target `evprwbxuwrmevnutrfpj`. Site URL and authorized redirect URLs must be set to the apex by the owner (Section 14, step 5). No service-role key is exposed to browsers (`VITE_SUPABASE_PUBLISHABLE_KEY` only; gate enforces key separation).

---

## 6. Database preservation and backup

**Authorized hosted project (`helpa`, evprwbxuwrmevnutrfpj):** verified read-only — `hm_languages` 34 rows seeded; `hm_mentors` 0 rows (reconstructed directory empty); legacy `mentors` 3 rows and legacy `profiles` 3 rows intact; `hm_bookings`/`hm_udaan_enrollments` correctly 401 to anon (RLS); `hm_events` 404 (operations migration **not applied** on hosted — deferred by owner); `rpc/helpamart_release_ready` 401 to anon. No data was deleted, reset, or overwritten.

**Retired project (`hespppkftlslbcsizyur`):** inaccessible; no owner backup; its records (~67 profiles / 17 published mentors / 16 avatars per prior observations) documented as unrecoverable and must not be imported or referenced.

**Backup:** hosted backup + isolated restore could **not** be performed by this agent — requires the owner's client certificate and Supabase DB CA (`scripts/backup.sh`, `scripts/Helpa-backup.command` / `Helpa-restore.command`). Local verification pattern: `scripts/test-db.sh --restore` previously restored an encrypted synthetic dump into an isolated instance matching 6 tables; migration replay and concurrent-booking test pass in an ephemeral local PostgreSQL.

**Rollback plan (data-compatible, no data loss):** `helpa` hosted data is never touched by any rollback tier.
- Tier 1 (preferred): re-alias `helpamart.com` to the previous reconstruction production deployment `helpamart-m0gha5509` (verified earlier: health matched:true, same `helpa` DB) — no data loss, same app family.
- Tier 2: `git revert` of `3c67aa0` + redeploy `codex/helpamart-reconstruction` — code-level rollback, same DB.
- Tier 3 (emergency DNS-only): re-alias to legacy `helpamart-a5rmz3dof` — restores the old dead-project site; not application-compatible; use only for DNS emergencies; `helpa` data still safe.

The pending operations migration (`20261219132331`) remains **unapplied on hosted** pending backup/restore verification (owner decision).

---

## 7. Domain routing readiness

**Desired final state** (vercel.json rules already committed; live assignment requires owner action):

| Host | Desired behavior | Mechanism | Current live state |
|---|---|---|---|
| `helpamart.com` | Serves latest verified production deployment (`dpl_2VE4CagZ8GJNasTHZY62v7SHbZro`) | Vercel domain alias (owner assigns) | Legacy deployment (`helpamart-a5rmz3dof`) |
| `www.helpamart.com` | Permanent (301/308) redirect → `helpamart.com`, paths + query preserved | Vercel domain redirect setting (owner adds domain + redirect) | Not a Vercel domain; serves legacy content via external DNS |
| `helpamart.vercel.app` | Public website traffic → `https://helpamart.com`; `/api/*` still resolves | `vercel.json` redirect rule, `/api/` excluded | Servers legacy deployment (old vercel.json without redirect) until new deployment assigned |
| Preview deployments | Unchanged, available for dev/testing | Vercel preview | Unchanged |

**No redirect loops:** vercel.json redirects target apex only; apex has no redirect rule; Vercel domain redirect (www→apex) and vercel.json rule share one destination. HTTPS: Vercel manages certificates automatically for `helpamart.com` and `www.helpamart.com` once assigned; preserve Hostinger nameservers and MX/SPF/DKIM/DMARC/Google Search Console records — no DNS changes required for the apex since `helpamart.com` is already a Vercel domain (third-party registrar, 78d).

**Owner actions (Section 14):**
1. Vercel dashboard → Domains → assign `helpamart.com` to deployment `dpl_2VE4CagZ8GJNasTHZY62v7SHbZro` (or `vercel promote` + alias): https://vercel.com/adityavawhal15-makers-projects/helpamart/domains
2. Add `www.helpamart.com` as a domain with redirect → `https://helpamart.com` (permanent).
3. Confirm `helpamart.vercel.app` redirect rule (already in vercel.json) is live after assignment; `/api/*` excluded.
4. Do **not** change Hostinger nameservers or delete MX/SPF/DKIM/DMARC/GSC records.

---

## 8. Google authentication status

- OAuth client configured for organizer account `ourhelpatrust10@gmail.com`; scopes include `https://www.googleapis.com/auth/meetings.space.created`.
- `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` present in Production and Preview. **The secret was previously visible in a screenshot → treated as exposed.** Rotation procedure (Section 12) prepared; **no revocation until replacement verified**.
- Supabase Auth Site URL must be set to `https://helpamart.com` with redirect URLs `https://helpamart.com/**`, `https://www.helpamart.com/**`, and the preview URL (owner, Supabase Dashboard).
- Google Sign-In, email registration/verification, recovery, session refresh, logout, profile creation, TOTP: implemented server-side (`api/_auth.ts` enforces the authorized project, AAL2 + verified TOTP for admin; RLS on all tables); **hosted end-to-end verification pending owner cutover.**
- No broad production redirect wildcards configured.

---

## 9. Google Meet status and demonstration video sequence

**Implementation state (verified locally + staged deploy):**
- Correct OAuth client (`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`); Production redirect URI `https://helpamart.com/api/admin-meet-callback` registered in code and env; `resolveMeetRedirectUri()` returns apex in production.
- OAuth state validation via `ADMIN_SECRET`-signed round-trip (`api/admin-meet-connect.ts`, `api/admin-meet-callback.ts`).
- Token storage: `helpamart_meet` / `helpamart_organizer` connection keys; refresh-token handling and expired/revoked authorization errors handled (`GoogleMeetError` with retryable/uncertainCreation flags).
- `MEET_REQUIRED_SCOPE = https://www.googleapis.com/auth/meetings.space.created`; confirmed bookings create real Meet meeting spaces; links stored on `hm_bookings` via single-winner `meet_claim` lock (`api/_finalize.ts`); organizer credentials never exposed to browsers (server-only env, CORS allow-list).
- Organizer re-consent and **real production meeting creation are pending owner cutover.**

**Sensitive-scope approval:** NOT claimed. Google sensitive-scope verification requires a demonstration video. Recording sequence (after production is live on `https://helpamart.com` and organizer has re-consented):

1. Open `https://helpamart.com/admin/meet`; sign in as `ourhelpatrust10@gmail.com`.
2. Click "Connect Google Meet"; the Google consent screen displays the `meetings.space.created` scope.
3. Authorize; the app receives the authorization code at `https://helpamart.com/api/admin-meet-callback` and exchanges it for tokens (state validated).
4. Create a mentor→student booking and confirm it (payment sandbox).
5. Show the system creating a Google Meet space and the meeting link stored on the booking.
6. Show the mentor and student receiving the same meeting link (email + booking page).
7. Simulate an expired access token → refresh-token grant obtains a new token → booking flow completes.
8. Simulate revocation (Google Account → revoke access) → app surfaces a clear re-consent required error; no silent failure.
9. Show the browser bundle and frontend contain no organizer credentials (only `VITE_` public values).

Submit this video to Google Cloud Console → OAuth consent screen → verification. Do not claim sensitive-scope approval until Google approves it.

---

## 10. Mentor onboarding and admin workflow status

Flow implemented and unit-tested: register → email OTP verification → mentor onboarding (fields including `language_details`) → profile saved to `hm_mentors` with `hm_languages` compatibility → credentials uploaded to private Supabase Storage → admin review queue (`api/admin-mentors.ts`) → admin approve/reject (AAL2 + verified TOTP required) → approved mentor discoverable → unauthorized users denied (anon admin API 401) → profile editing per review policy. No security bypasses, fake verification states, or unrestricted DB permissions. UI/design unchanged. **Hosted end-to-end verification pending owner cutover (admin account `hello@helpamart.com` must be provisioned with role + TOTP first — Section 14, step 8).**

---

## 11. Booking status

Mentor availability, booking creation, duplicate prevention, concurrent-finalizer single-winner claim, server-controlled status transitions (`payment_status` only via Cashfree webhook/verify; cancellation server-side), booking confirmation, cancellation/rescheduling, notification delivery, webhook HMAC verification — implemented and covered by unit tests (78 passed) and isolated DB concurrency test. **Hosted verification pending.**

---

## 12. Payment status

**Cashfree processing is DISABLED in production.** Application code enforces `sandboxPaymentsAllowed() === false` and `paymentConfiguration()` throws when `VERCEL_ENV === production`, regardless of `CASHFREE_ENVIRONMENT`. Production `CASHFREE_ENVIRONMENT` is now `sandbox` (gate alignment only — not an enablement of live payments). No live charges. No webhook endpoint processing live events. Credentials present in env; sandbox compatibility must be confirmed by the owner before any future enablement. Limitation clearly identified: live payment processing is not ready and remains off.

---

## 13. SEO and official startup identity

- Canonical tag: `https://helpamart.com/` (index.html, apex on staged build).
- OG/Twitter meta: `og:url`, `og:image`, `twitter:image` all `https://helpamart.com/...`; `og:site_name: Helpamart`; application name "Helpamart".
- `public/robots.txt`: `Sitemap: https://helpamart.com/sitemap.xml`; disallows `/admin`, `/dashboard`, `/mentor-dashboard`, `/api`, `/login`, `/signup`, `/recover`, `/password`, result pages, `/mentor/*/book`.
- `public/sitemap.xml`: 13 public routes, all `https://helpamart.com/...`.
- Public privacy policy and terms of service routes preserved (unchanged UI).
- Support email: `hello@helpamart.com` (`SMTP_FROM`, `SUPPORT_EMAIL` default).
- Google Search Console verification: preserve the existing TXT/CNAME record; no DNS changes planned.

---

## 14. Remaining manual owner actions (single consolidated checklist)

**Dashboard links**
- Vercel project dashboard: https://vercel.com/adityavawhal15-makers-projects/helpamart
- Domains: https://vercel.com/adityavawhal15-makers-projects/helpamart/domains
- Environment variables: https://vercel.com/adityavawhal15-makers-projects/helpamart/settings/environment-variables
- Google Cloud Console: https://console.cloud.google.com (project owning the Helpamart OAuth client; organizer `ourhelpatrust10@gmail.com`)
- Supabase Auth URL config: https://app.supabase.com/project/evprwbxuwrmevnutrfpj/auth/url-configuration

| # | Action | Dashboard / field | Required value | Expected result |
|---|---|---|---|---|
| 1 | Assign apex domain to the new staged deployment | Vercel → Domains → `helpamart.com` → assign to deployment `dpl_2VE4CagZ8GJNasTHZY62v7SHbZro` (or `vercel promote dpl_2VE4CagZ8GJNasTHZY62v7SHbZro` then alias) | Deployment `dpl_2VE4CagZ8GJNasTHZY62v7SHbZro` | `https://helpamart.com` serves the reconstruction build (canonical apex in HTML) |
| 2 | Configure permanent www redirect | Vercel → Domains → add `www.helpamart.com` → redirect → `https://helpamart.com` (301/308, preserve path + query) | `www.helpamart.com → https://helpamart.com` | `www.helpamart.com/` permanently redirects to apex; no loop |
| 3 | Confirm vercel.app redirect is live | Vercel → Domains; `vercel.json` already contains the rule (`helpamart.vercel.app` → apex, `/api/` excluded) | Rule active on assigned deployment | `https://helpamart.vercel.app/` → apex; `.../api/health` still resolves |
| 4 | Register apex Meet callback in Google Cloud | Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client IDs → Authorized redirect URIs | Add `https://helpamart.com/api/admin-meet-callback` (keep `https://www.helpamart.com/api/admin-meet-callback` during transition) | OAuth callback at apex accepted by Google |
| 5 | Configure Supabase Auth URLs | Supabase Dashboard → Authentication → URL configuration | Site URL `https://helpamart.com`; add `https://helpamart.com/**`, `https://www.helpamart.com/**`, preview URL | Auth callbacks (recovery, OAuth) resolve at apex |
| 6 | Hosted backup + isolated restore | Owner's `Helpa-backup.command` / `Helpa-restore.command` (client cert + Supabase DB CA required) | Verified backup of `helpa`; restore matched in isolated environment | Backup exists; restore procedure proven; precondition for operations migration |
| 7 | Legacy data decision | Owner decision (no silent abandonment) | A. Fresh start (re-registration), or B. Controlled import of the 3 legacy mentors/profiles into `hm_mentors`/`hm_profiles` by `auth.users.id` | Legacy accounts preserved or intentionally migrated |
| 8 | Provision administrator | Supabase Dashboard / `scripts/provision-admin.mjs` | `hello@helpamart.com`: Auth user, `app_metadata.role = admin/super_admin`, email confirmed, TOTP enrolled | Admin review queue accessible only to verified MFA admin |
| 9 | Re-consent Meet organizer | `https://helpamart.com/admin/meet` (after step 1) | Organizer `ourhelpatrust10@gmail.com` authorizes `meetings.space.created` | Real Google Meet links creatable on production |
| 10 | Record Google OAuth demo video | Section 9 sequence | Video covering consent, token exchange, Meet creation, refresh, revocation | Submit to Google for sensitive-scope verification |
| 11 | Rotate exposed Google OAuth client secret | Google Cloud Console → new client secret → Vercel Production + Preview env vars (`GOOGLE_CLIENT_SECRET`) → verify Meet flow → revoke old secret | New secret in Production and Preview; old revoked only after verification | No exposed credentials remain in use |
| 12 | Confirm Cashfree sandbox credentials | Cashfree Merchant Dashboard | Sandbox `APP_ID`/`SECRET_KEY` match Production env; processing stays disabled in code | Sandbox compatible; live payments remain off |
| 13 | Final cutover approval | Owner approval of this report | — | Live domain switched to `https://helpamart.com` |

---

## 15. Staged deployment URL

`https://helpamart-8brca0079-adityavawhal15-makers-projects.vercel.app` — production-targeted (`dpl_2VE4CagZ8GJNasTHZY62v7SHbZro`, commit `3c67aa0`), `--skip-domain` so **no live domain was assigned**. Vercel Authentication protected; use `vercel curl <url>` or the Vercel dashboard to inspect. Owner verifies here before authorizing cutover.

---

## 16. Exact production promotion procedure (after owner approval of items 1–13)

1. Owner verifies the staged deployment URL (health, auth, booking, Meet consent, emails).
2. Owner executes Section 14 items 1–5 (domains, Google Cloud, Supabase Auth URLs).
3. Verify: `https://helpamart.com/` → 200 with canonical apex HTML and bundle index referencing only `evprwbxuwrmevnutrfpj`; `https://www.helpamart.com/` → permanent redirect to apex; `https://helpamart.vercel.app/` → redirect to apex while `/api/*` works; `/robots.txt` and `/sitemap.xml` return real apex content; `/api/health` → `matched:true`; anonymous admin routes → 401.
4. Owner executes items 6–13 (backup/restore, data decision, admin provisioning, Meet re-consent + demo video, secret rotation, Cashfree confirmation).
5. Go-live: traffic flows on `https://helpamart.com`. No merge into `main`; branch `codex/helpamart-reconstruction` remains the release branch.

---

## 17. Verified rollback procedure (no data loss)

- **Tier 1:** Re-alias `helpamart.com` in Vercel Domains to the previous reconstruction production deployment `helpamart-m0gha5509` (same `helpa` DB; verified health matched:true previously). Fastest, fully compatible.
- **Tier 2:** `git revert 3c67aa0` on `codex/helpamart-reconstruction`, push, redeploy; same DB.
- **Tier 3 (DNS emergency only):** Re-alias `helpamart.com` to legacy `helpamart-a5rmz3dof`. Not application-compatible (dead Supabase project); `helpa` data remains safe.
- Never run the operations migration on hosted without backup + restore verification. Hosted `helpa` data is never deleted or overwritten by any rollback.

---

## 18. Assumptions and unresolved blockers

| Item | Status | Basis |
|---|---|---|
| Hosted Auth flows end-to-end | Unverified | Requires live cutover + admin provisioning (owner items 5, 8) |
| SMTP email delivery | Unverified | Requires owner SMTP credential confirmation (item 12 adjacent) |
| Hosted backup/restore | Not performed | Requires owner client cert + DB CA (item 6) |
| Live domain routing | Not switched | Awaiting owner cutover approval (items 1–3) |
| Google Meet real meeting creation | Pending production consent | Organizer re-consent + demo video (items 9, 10) |
| Sensitive OAuth scope approval | Not claimed | Requires Google approval after video submission |
| Cashfree live payments | Disabled | Preserved disabled state; sandbox confirmation by owner |
| Legacy data import | Decision pending | Fresh start vs controlled import (item 7) |

**No security bypass was introduced, no credential was revoked, no live payment was enabled, no hosted data was modified, and no duplicate project was created.** The repository tree is clean except the two untracked pre-existing report artifacts (`HELPAMART_DOMAIN_CUTOVER_PLAN.md`, `HELPAMART_PRODUCTION_RECOVERY_REPORT.md`) and this report file, which are not committed source changes.

**Final acceptance criterion:** secure, stable, verified Helpamart production on `https://helpamart.com` — ready for owner cutover approval.
