# HELPAMART — production recovery inspection and release plan

**21 December 2026 · verified against the local repository, GitHub remote, live helpamart.com and the hosted `helpa` project**

This report records what was independently re-verified in this session. Where the earlier
Codex reports are still accurate they are referenced, not repeated. Nothing here is a
recommendation to weaken security or to deploy legacy code.

---

## 1. Current architecture

- **Frontend** — React 19 + Vite 7 + React Router 7 SPA (`src/`), Tailwind 4, framer-motion.
  Auth/session via `@supabase/supabase-js` against the `helpa` publishable key.
- **Backend** — Vercel serverless functions in `api/` (22 handlers + `_`-prefixed shared
  helpers). `api/_auth.ts` is the single server-side gate: it rejects any project other than
  `evprwbxuwrmevnutrfpj` and decodes JWT claims before trusting them.
- **Database** — Supabase `helpa` (`evprwbxuwrmevnutrfpj`, Sydney). Reconstruction uses the
  `hm_`-prefixed model (`hm_mentors`, `hm_profiles`, `hm_bookings`, `hm_languages`, …) with RLS.
  Legacy tables (`mentors`, `profiles`, `mentor_public_view`) still exist alongside.
- **Integrations** — Google Calendar/Meet organizer OAuth, Cashfree payments, SMTP (nodemailer),
  Supabase Storage (public `avatars`, private mentor-credentials).
- **Ops profile** — disabled. `HELPAMART_OPERATIONS` / `VITE_OPERATIONS` are intentionally off;
  the extra operations tables/functions (`hm_events`, `hm_deliveries`, …) are **not** on hosted.

## 2. Exact live deployment details (verified this session)

| Surface | Verified result |
|---|---|
| `https://helpamart.com` | `308 → https://www.helpamart.com/` |
| `https://www.helpamart.com` | `200`, serves `/assets/index-D3_KUb5X.js` |
| That bundle | contains **only** `hespppkftlslbcsizyur.supabase.co` — the inaccessible old project |
| Latest Production commit | `d56e42b` on `main` (legacy, pre-reconstruction) |
| Reconstruction branch | `codex/helpamart-reconstruction` @ `c447e77` (gate edit), clean tree, **1 ahead** of `origin` |
| Divergence | `origin/main` … `codex/helpamart-reconstruction` = **0 behind / 17 ahead** |
| Tool access | `vercel` CLI **69.6.0, authenticated as `adityavawhal15-maker`**; `gh` present via keychain; Supabase CLI still cannot see `helpa` |

### 2a. Staged Production deployment (built and verified this session)

| Field | Value |
|---|---|
| Deployment id | `dpl_H4hLuEn33XS5RozMbTQmw7dYpvCv` |
| URL | `https://helpamart-m0gha5509-adityavawhal15-makers-projects.vercel.app` |
| Target / state | **production** / **READY** |
| Branch / SHA | `codex/helpamart-reconstruction` / `c447e77634e1` |
| `/api/health` | `{"project":"evprwbxuwrmevnutrfpj","matched":true,"operations":false,"publicSchema":true,"serverSchema":true}` |
| Served bundle | `/assets/index-CJQpgYrp.js` — `evprwbxuwrmevnutrfpj` ×1, `hespppkftlslbcsizyur` ×**0** |
| Admin routes (anon) | `401 {"error":"Please sign in again."}` (server-side gate holds) |
| `helpamart.com` alias | **unchanged** → legacy `helpamart-a5rmz3dof` (`autoAssignCustomDomains: false`) |

**Root cause confirmed unchanged:** the live domain still serves the legacy bundle that writes
`language_details` to the legacy `mentors` table on the old project. Redeploying `main` cannot
fix this; only releasing the reconstruction can.

## 3. Reconstruction status (re-verified locally)

All of the following passed in this session on Node 25 / PostgreSQL 14:

| Check | Result |
|---|---|
| `npm ci --ignore-scripts` | ok (deprecation warning on a transitive glob only) |
| `npm run lint` (oxlint, `--deny-warnings`) | 0 warnings, 0 errors, 128 files |
| `npm run check:api` (strict `tsc` on `api/`) | clean |
| `npm test` | **71 / 71 passed** |
| `npm run build` | ok; emits `index-C3145xrh.js` (bundle-size warning only) |
| `npm run test:db` | migrations `20261218103241`, `20261218103251`, `20261219132331` replayed; seed, checks and **concurrent-booking race (exactly one winner)** passed |
| `bash scripts/test-db.sh --upgrade` | legacy upgrade path + sentinel preserved |
| `bash scripts/test-db.sh --restore` | encrypted synthetic dump → isolated restore matched **6 tables** |
| Retired-project scan in `src/api/scripts/supabase/public` | **no** `hespppkftlslbcsizyur` reference |

These are local/isolated results. They prove the candidate code and migrations are sound. They
are **not** proof of hosted Auth, provider, payment or email behaviour.

## 4. Hosted `helpa` state (verified read-only via the public key)

| Probe | Result |
|---|---|
| `hm_mentors` (public) | `200`, **0 rows** (directory is empty) |
| `mentors` (legacy, public) | `200`, **3 rows** (legacy mentors still present) |
| `hm_languages` | `200`, 34 languages seeded |
| `hm_bookings` / `hm_udaan_enrollments` | `401` to anon (RLS — correct) |
| `hm_events` | `404` → **operations migration not applied** |
| `rpc/helpamart_release_ready` | `401` to anon (privileged RPC — correct) |

This matches the prior report: hosted has the 3 legacy mentors, an empty reconstructed model,
and no operations tables.

## 5. Environment variable audit

Every variable referenced by runtime code (names only, no values):

| Name | Purpose | Required | Secret | Scope |
|---|---|---|---|---|
| `VITE_SUPABASE_URL` | browser Supabase URL | yes | no | public |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | browser anon key (must start `sb_publishable_`) | yes | no | public |
| `SUPABASE_URL` | server Supabase URL (must equal the authorized project) | yes | no | server |
| `SUPABASE_SERVICE_ROLE_KEY` | privileged server key | yes | **yes** | server only |
| `APP_URL` | canonical origin for redirects/links | yes | no | server |
| `ADMIN_SECRET` | OAuth round-trip state only (≥32 chars) | yes | **yes** | server |
| `ADMIN_NOTIFICATION_EMAIL` | admin alert recipient | yes | no | server |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | organizer OAuth client | yes | secret for the latter | server |
| `GOOGLE_MEET_ORGANIZER_EMAIL` | must equal the consenting account | yes | no | server |
| `GOOGLE_MEET_REDIRECT_URI` | must equal `<APP_URL>/api/admin-meet-callback` | yes | no | server |
| `SMTP_HOST/PORT/USER/PASS/FROM` | application email | yes | `SMTP_PASS` secret | server |
| `SUPPORT_EMAIL`, `UDAAN_NOTIFICATION_EMAIL` | recipients (default `hello@helpamart.com`) | optional | no | server |
| `TEST_RECIPIENT` | Preview-only mail allow-list | Preview only | no | server |
| `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY` | payments | yes | key secret | server |
| `CASHFREE_ENVIRONMENT` | `sandbox` on Preview, `production` on Prod | yes | no | server |
| `CASHFREE_WEBHOOK_SECRET` | webhook HMAC key | optional | **yes** | server |
| `HELPAMART_OPERATIONS`, `VITE_OPERATIONS` | enable operations profile | yes (Prod gate) | no | server + public |
| `CRON_SECRET` | worker auth (≥32 chars) | Prod gate | **yes** | server |
| `REMINDER_SECRET` | edge-function/scheduler auth | optional | **yes** | server |
| `SCHEMA_REPORT`, `DEV` | tooling/test only | optional | no | local |

**Legacy/obsolete in the Vercel project, unused by the reconstruction** — `GOOGLE_CALENDAR_REDIRECT_URI`
and `SUPABASE_ANON_KEY` were confirmed **unreferenced by any runtime code** and **removed from
Production this session**. `GOOGLE_REDIRECT_URI` / `SUPABASE_SERVICE_ROLE_KEY__` and any
Stripe/Twilio-era names were not present.

### Verified Production state after this session

- Production env now holds **exactly 20 names**: the 15 gate-required plus `SUPABASE_SERVICE_ROLE_KEY`,
  `GOOGLE_MEET_ORGANIZER_EMAIL`, `GOOGLE_MEET_REDIRECT_URI`, `ADMIN_NOTIFICATION_EMAIL`, `CRON_SECRET`.
- `ADMIN_SECRET` and `CRON_SECRET` were too short for the gate (unreadable `[SENSITIVE]`) and were
  **rotated to fresh 64-char values** (Production only). Neither is an external-provider credential:
  `ADMIN_SECRET` signs the OAuth `state` round-trip; `CRON_SECRET` guards the worker path, which is
  disabled while Operations is off.
- Preview env is scoped to `codex/helpamart-reconstruction`; Development is empty (local `.env` only).
- With Operations off on **both** sides, the gate's operations-consistency check is satisfied.

`.env.example` was rewritten this session to list **only** real variable names and placeholders,
grouped by scope, with the "no secrets in `VITE_`" rule stated inline.

### Credentials to retain vs replace

- **Retain** — `VITE_SUPABASE_PUBLISHABLE_KEY` (verified working: public read `200`), the
  authorized `SUPABASE_URL`/`VITE_SUPABASE_URL`, `GOOGLE_MEET_ORGANIZER_EMAIL`,
  `ADMIN_NOTIFICATION_EMAIL`. The Preview `SUPABASE_SERVICE_ROLE_KEY` was already verified in a
  prior private session; do not re-enter it while it still returns Preview health `200`.
- **Replace** — any credential tied to the inaccessible old project, and any that cannot be
  shown to belong to an account the owner still controls: the old `SUPABASE_SERVICE_ROLE_KEY`
  (October-dated, project unverified), `GOOGLE_CLIENT_ID/SECRET` if the OAuth client was created
  under a lost account, `CASHFREE_*` if not on an accessible merchant, and `SMTP_PASS` if the
  mailbox credentials are unknown.
- **Manual only** — every secret above must be entered through Vercel/the provider dashboard or
  the private `Helpa-*.command` prompts. Do not paste them into chat.

## 6. Provider configuration required (owner-controlled)

1. **Google OAuth** — create/confirm a Web client under the account owning `ourhelpatrust10@…`.
   Authorized redirect URI, exactly: `https://www.helpamart.com/api/admin-meet-callback`
   (and, for Preview, the branch URL variant). Minimum scope is whatever `MEET_REQUIRED_SCOPE`
   declares in `api/_googleMeet.ts`. Consent screen must allow the organizer account.
2. **Cashfree** — confirm the merchant account is accessible, then keep **sandbox** in
   Development/Preview and **production** only in Production. Webhook URL is
   `/api/cashfree-webhook`.
3. **SMTP** — identify the real provider (template assumes Hostinger `smtp.hostinger.com:587`),
   verify auth/TLS, sender authorization and SPF/DKIM/DMARC for `helpamart.com`.
4. **Supabase Auth email** — separate from app SMTP; confirm sender + templates + redirect URLs
   point at `https://www.helpamart.com` and the authorized Preview URL.
5. **Administrator** — provision `hello@helpamart.com` as an Auth user, set
   `app_metadata.role = ` admin/super_admin, enroll TOTP. `api/_auth.ts` requires **AAL2 + verified
   TOTP** for every admin route; `ADMIN_SECRET` alone grants nothing.

## 7. Mandatory production blockers

| # | Blocker | Status | Who |
|---|---|---|---|
| B1 | Operations migration `20261219132331` | **Deferred by owner** — Operations is optional; the app works with it off. Apply only after B2. | owner/private DB terminal |
| B2 | Verified hosted backup + isolated restore of `helpa` | **Open** — precondition for B1 and the §8 import | owner (`Helpa-backup.command` / `Helpa-restore.command`) |
| B3 | Production Vercel env complete/valid | **Resolved this session** — gate passes; Production build succeeded | done |
| B4 | Valid Google OAuth client + organizer consent | **Open** — needs an admin session + consent screen | owner |
| B5 | Admin account verified + role + TOTP | **Open** — required for B4 and the approval workflow | owner |
| B6 | Merge reconstruction → `main`; assign `helpamart.com` | **Staged & verified; awaiting approval** | owner approval, then I execute |
| B7 | Data-transition decision (§8) | **Open** — decides whether the 3 legacy mentors are imported | owner |

**Release-blocking to switch live traffic:** B5 + B6 (approval). **Not blocking the switch:** B1, B2, B7
(deferred by owner). B4 gates only real Meet links, not the rest of the site.

Optional, non-blocking: bundle splitting (main chunk 657 kB), advisor cleanups (mutable search
path, `security definer view`, duplicate permissive policies), enabling leaked-password
protection.

## 8. Existing data recovery assessment

- **Accessible in `helpa`** — 4 Auth accounts, 3 legacy `profiles`, 3 legacy `mentors` (verified
  this session), 3 availability rows. Storage currently holds **no** objects.
- **Not accessible** — the old project `hespppkftlslbcsizyur`. Its ~67 profiles / 17 published
  mentors / 16 avatars are historical observations only; there is no owner backup and no lawful
  way to read it. Those users, sessions, bookings, payments and files cannot be recovered.
- **No data migration has occurred** — the reconstruction model is connected but reads/writes
  `hm_` tables; the 3 legacy mentors are **not** visible in the new directory.
- **What is safely recoverable** — the 3 legacy mentor profiles *can* be imported into
  `hm_mentors` if the owner confirms their identity/consent, using a mapped script; Auth
  identities are preserved by matching `auth.users.id`.
- **Impact if cut over with no action** — old-project users lose access and must re-register;
  legacy mentors must reapply or be imported; historic bookings/payments are unrecoverable.
- **Required decision** — fresh start with re-registration, or controlled import of the
  recoverable records first. **Explicit owner approval is needed before cutover.**
- **Security fix needed on the accessible side** — the legacy `mentor_public_view` is still
  flagged as a `security definer` view; review its owner/grants on a restored copy before, or
  independently of, cutover.

## 9. Prioritised execution plan

**Done this session**

- Reconciled the reconstruction with an Operations-optional release and committed it (`c447e77`).
- Rotated `ADMIN_SECRET`/`CRON_SECRET` and removed the two obsolete Production vars → gate **passes**.
- Built and verified a **staged Production** deployment (`dpl_H4hLuEn33XS5RozMbTQmw7dYpvCv`) on the
  authorized project, with `helpamart.com` left untouched.

**Remaining**

1. **(Owner)** Provision `hello@helpamart.com`: Auth user + `app_metadata.role` + TOTP via
   `scripts/provision-admin.mjs` (read-only check → approve the UUID → `--apply`).
2. **(Owner, with the admin session)** Re-consent the Google organizer at the Meet status panel on the
   staged URL; run the Cashfree and Meet diagnostics; send a real SMTP test.
3. **(Owner, do not skip for Operations/import)** `Helpa-backup.command` → `Helpa-restore.command`,
   keep the non-secret report path; then optionally apply the Operations migration and import the
   §8 mentors.
4. **(After explicit approval)** Merge `codex/helpamart-reconstruction` → `main`, push, and assign
   `helpamart.com` to a fresh Production deployment. `git push` from this repo works; I can execute
   the merge/push the moment you approve.

## 10. What I can still do autonomously, once unblocked

- Merge + push the reconstruction branch (GitHub write access verified) and re-run CI.
- Re-run the full local suite after any change (all green today).
- Write and dry-run the legacy-mentor import, the live-domain network check, and the
  onboarding persistence check — all of which only need a deployed URL to verify against.
- Re-scan for retired-project references and secret leakage before release.

**Blocked purely on credentials/session, not on code:** the Supabase CLI session cannot see `helpa`,
and every remaining verification (admin role, TOTP, Google consent, Cashfree lookup, SMTP send)
requires an authenticated administrator session or the owner-run `Helpa-*.command` helpers.
