# HELPAMART — revised cutover plan (apex canonical) & final pre-cutover report

**21 December 2026 · canonical domain revised to `https://helpamart.com` (apex, no www).**
The approved Section 6 source changes have been **applied**. No live domain switch has been
performed. Nothing was deployed. This document is the revised plan + the pre-cutover status.

---

## 1. Canonical revision (what changed)

| Rule | Previous | **Now** |
|---|---|---|
| Canonical origin | `https://www.helpamart.com` | **`https://helpamart.com`** |
| Primary production domain | `www.helpamart.com` | **`helpamart.com`** |
| Redirect | apex → www (308) | **www → apex (301/308)** |
| `APP_URL` | `https://www.helpamart.com` | **`https://helpamart.com`** |
| `GOOGLE_MEET_REDIRECT_URI` | `https://www.helpamart.com/api/admin-meet-callback` | **`https://helpamart.com/api/admin-meet-callback`** |
| Auth recovery / OAuth redirects | www | **apex** |
| Email links, SEO, sitemap, robots | apex/`www` mixed | **apex everywhere** |

The existing `www` OAuth callback is **kept registered in Google Cloud until the apex flow is
verified** (your requirement), then may be removed later.

---

## 2. Approved source changes — applied and verified

### Files changed (12 modified, 2 added)
| File | Change |
|---|---|
| [supabase.ts](file:///Users/theaditronik/Desktop/HELPAAY/src/lib/supabase.ts) | `getCanonicalOrigin()` now returns apex `https://helpamart.com` (SSR fallback + any `*.helpamart.com` host) |
| [AccountSecurity.tsx](file:///Users/theaditronik/Desktop/HELPAAY/src/pages/AccountSecurity.tsx#L106) | recovery link now `getProductionRedirectUrl('/recover')` (canonical apex) + the TOTP-enrollment fix |
| [index.html](file:///Users/theaditronik/Desktop/HELPAAY/index.html) | canonical + Open Graph + Twitter meta, all apex |
| [vercel.json](file:///Users/theaditronik/Desktop/HELPAAY/vercel.json) | host-conditional redirect `helpamart.vercel.app → https://helpamart.com` **excluding `/api/`** |
| [public/robots.txt](file:///Users/theaditronik/Desktop/HELPAAY/public/robots.txt) | new — disallows `/admin`, `/dashboard`, `/mentor-dashboard`, `/api`; sitemap → apex |
| [public/sitemap.xml](file:///Users/theaditronik/Desktop/HELPAAY/public/sitemap.xml) | new — 13 public routes, all apex |
| [api/_googleMeet.ts](file:///Users/theaditronik/Desktop/HELPAAY/api/_googleMeet.ts) | fallback default → apex (CORS allow-list still accepts apex **and** www during transition) |
| [api/cashfree.ts](file:///Users/theaditronik/Desktop/HELPAAY/api/cashfree.ts#L56) · [api/udaan.ts](file:///Users/theaditronik/Desktop/HELPAAY/api/udaan.ts) | URL fallback default → apex (**no** Cashfree behaviour/credential change) |
| [scripts/check-release.mjs](file:///Users/theaditronik/Desktop/HELPAAY/scripts/check-release.mjs#L31) | release gate now **requires** `APP_URL === https://helpamart.com` |
| [supabase/config.toml](file:///Users/theaditronik/Desktop/HELPAAY/supabase/config.toml#L30) · [send-reminders](file:///Users/theaditronik/Desktop/HELPAAY/supabase/functions/send-reminders/index.ts#L38) | `site_url` / `APP_URL` default → apex |
| [.env.example](file:///Users/theaditronik/Desktop/HELPAAY/.env.example#L6) · [tests/google-meet-integration.test.mjs](file:///Users/theaditronik/Desktop/HELPAAY/tests/google-meet-integration.test.mjs) | docs/tests updated to apex |

### Local verification (all green, this session)
| Check | Result |
|---|---|
| `npm run lint` (oxlint, `--deny-warnings`) | **0 warnings, 0 errors** (128 files) |
| `npm run check:api` (strict `tsc` on `api/`) | **clean** |
| `npm test` | **71 / 71 passed** |
| `npm run build` | **ok** (`dist/index.html` canonical = `https://helpamart.com/`) |
| `npm run test:db` | migrations replayed, seed/checks pass, **concurrent-booking race = exactly one winner** |
| Built bundle scan | `evprwbxuwrmevnutrfpj` ×1, `hespppkftlslbcsizyur` ×0, `vercel.app` ×0 |
| Repo scan (`!*.md`) | no `www.helpamart.com` left except the intentional CORS allow-list entry |

---

## 3. Mandatory checks — status

| # | Check | Status | Notes |
|---|---|---|---|
| 1 | Production env vars confirmed | ⚠️ **blocked** | Production scope holds **19** names. **`GOOGLE_CLIENT_SECRET` is MISSING** (Preview-only). `APP_URL` and `GOOGLE_MEET_REDIRECT_URI` must be changed to apex. |
| 2 | Google OAuth + Supabase Auth redirect config | ⚠️ **owner action** | Add apex callback to Google Cloud (keep www); set Supabase Auth Site URL = apex, allow `https://helpamart.com/**` + `https://www.helpamart.com/**` + preview. |
| 3 | Backup + isolated restore | ⚠️ **owner action** | Local restore path (`test-db.sh`) passes. **Hosted** backup ([backup.sh](file:///Users/theaditronik/Desktop/HELPAAY/scripts/backup.sh)) needs the owner's client cert + Supabase DB CA — cannot be run by the agent. |
| 4 | Legacy user/mentor data preservation | ✅ **assessed** (decision required) | Live read-only: legacy `mentors` = **3 rows**, legacy `profiles` = **3 rows**; reconstruction `hm_mentors` = **1**; no import performed. Nothing is silently abandoned — see §5. |
| 5 | Fresh production deployment verified vs `evprwbxuwrmevnutrfpj` | ⏳ **pending deploy** | The gate now blocks a production build until `APP_URL` = apex, so the deploy must follow the owner env change. |
| 6 | E2E: auth, onboarding, approval, MFA, booking, Meet, notifications, emails | ✅ **verified on Preview** · ⏳ re-run on fresh prod | All flows already passed on the hosted preview; must be repeated on the production deployment at cutover. |
| 7 | Booking-status abuse audit | ✅ **done** | See §4 — no participant-writable status route. |
| 8 | Rollback restores routing + compatibility without data loss | ✅ **designed** | See §7 — tiered rollback; `helpa` data is never touched. |
| 9 | Unverified Cashfree disabled / safely unavailable | ✅ **unchanged** | No Cashfree config/credential/webhook change. |
| 10 | Google OAuth demo-video readiness | ⏳ **pending** | Depends on checks 1–6. |

---

## 4. Booking-status abuse audit (check 7)

**Finding: there is no client/participant endpoint that can write a booking status.** Every
`hm_bookings` mutation is server-controlled:

| Location | Mutation | Control |
|---|---|---|
| [\_settle.ts](file:///Users/theaditronik/Desktop/HELPAAY/api/_settle.ts#L21) | `payment_status='completed'` | Cashfree webhook/verify only |
| [cashfree.ts](file:///Users/theaditronik/Desktop/HELPAAY/api/cashfree.ts#L38) · [cashfree-verify-payment.ts](file:///Users/theaditronik/Desktop/HELPAAY/api/cashfree-verify-payment.ts#L24) | `status='cancelled'` on failure | server-side release |
| [\_finalize.ts](file:///Users/theaditronik/Desktop/HELPAAY/api/_finalize.ts#L263-L289) | `meet_claim` lock + Meet link save | single-winner claim |
| [\_operations.ts](file:///Users/theaditronik/Desktop/HELPAAY/api/_operations.ts#L78) | cancel | operations path (disabled) |

- Price is computed server-side (`paidPrice=9900`; free-first enforced by RPC/trigger), never trusted from the client.
- Direct table access: anon `hm_bookings` → **401**. RLS is enabled.
- **Residual:** an authenticated non-owner RLS write-probe against `hm_bookings` should be
  confirmed once with a real participant session (no code change expected).

---

## 5. Legacy data preservation (check 4)

- **Present in `helpa`:** legacy `mentors` **3**, legacy `profiles` **3** (≈3 users), reconstruction
  `hm_mentors` **1**. Prior sessions recorded ≈4 Auth accounts.
- **Not imported:** the reconstruction model reads/writes `hm_` tables; the legacy rows are **not**
  visible in the new directory.
- **Not recoverable:** the dead project `hespppkftlslbcsizyur` (no owner backup).
- **Decision required before cutover** (no silent abandonment):
  - **A. Fresh start** — legacy users re-register; no import.
  - **B. Controlled import** — map the 3 legacy mentors/profiles into `hm_mentors`/`hm_profiles`
    (identity preserved by `auth.users.id`) via a reviewed script.
- If cutover proceeds with **no action**, the 3 legacy accounts keep working on `helpa` (their Auth
  users are intact) but won't appear as mentors until approved/imported.

---

## 6. Cutover runbook (after your final authorization — not executed)

**Owner, before the switch**
1. Add `GOOGLE_CLIENT_SECRET` to the **Production** scope.
2. Set Production `APP_URL = https://helpamart.com` and
   `GOOGLE_MEET_REDIRECT_URI = https://helpamart.com/api/admin-meet-callback`.
3. Google Cloud: add authorized redirect URI `https://helpamart.com/api/admin-meet-callback`
   (**keep** the existing `www…/api/admin-meet-callback`).
4. Supabase Auth: Site URL `https://helpamart.com`; allow `https://helpamart.com/**`,
   `https://www.helpamart.com/**`, and the preview URL.
5. Complete the hosted backup + isolated restore (check 3).
6. Decide §5 (fresh start vs import).

**Execution (Method A)**
7. Commit + push the approved changes on `codex/helpamart-reconstruction`.
8. Build a fresh **production** deployment; confirm the release gate passes.
9. Verify the deployment: `/api/health` `matched:true`; bundle refs recon project only; anon admin routes `401`.
10. **Vercel domain change:** make `helpamart.com` the primary production domain and set
    `www.helpamart.com` to **redirect → `helpamart.com`** (replaces today's apex→www 308).
11. Alias `helpamart.com` + `www.helpamart.com` to the new production deployment; confirm the
    legacy `a5rmz3dof` no longer owns the domain.
12. Verify: apex `200` serving the reconstruction; www `308 → apex`; `/robots.txt` and
    `/sitemap.xml` return their real content; `helpamart.vercel.app` redirects humans to apex while
    `/api/*` still resolves; booking e2e + emails + Meet.
13. Re-consent the Meet organizer at `https://helpamart.com/admin/meet`; record the demo video.

> The `www → apex` redirect is a **Vercel domain setting**, not a `vercel.json` rule. The only
> `vercel.json` redirect added is for `helpamart.vercel.app`. This deliberately avoids a
> www⇄apex redirect loop.

---

## 7. Rollback (tiered — no data loss)

`helpa` data is never touched by any rollback, so newly created bookings/users/mentors persist.

| Tier | Action | Effect |
|---|---|---|
| 1 (preferred) | Re-alias the domain to the previous **reconstruction** production deployment (`helpamart-m0gha5509`, target production) | Same DB, same app family — fully compatible, no data loss |
| 2 | `git revert` the change commit + redeploy the branch | Code-level rollback, same DB |
| 3 (emergency only) | Re-alias the domain to legacy `helpamart-a5rmz3dof` | Restores the old (dead-project) site — **use only** for edge/DNS emergencies; data in `helpa` still safe |

**Note:** Tier 3 is *not* "application compatible" (it points at the dead project) — it exists only
as a DNS emergency stop. The compatible rollback is Tier 1/2.

---

## 8. Constraint compliance

| Constraint | Status |
|---|---|
| No design/UI changes | ✅ meta + config only; no component styling touched |
| No data loss | ✅ no migration run; no table written; rollback preserves `helpa` |
| No new Supabase project | ✅ `evprwbxuwrmevnutrfpj` only |
| No security bypasses | ✅ auth/MFA/RLS untouched |
| No secret exposure | ✅ no secret values read or printed |
| No destructive migrations | ✅ operations migration still unapplied |
| Operations migration on hold | ✅ untouched |
| Reliable rollback | ✅ §7 |
| Cashfree untouched | ✅ §4/§9 |

---

## 9. Approval gate

Everything above is **prepared, not executed**. To proceed to Method A I need:

1. **Owner actions** — §6 steps 1–6 (env changes, Google/Supabase redirects, hosted backup, data decision).
2. **Your explicit final authorization** to build + alias the production domain.

Until then, the live domain stays exactly as it is (legacy), and no production deployment is created.
