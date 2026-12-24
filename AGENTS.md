# AGENTS.md — Helpamart Mandatory Engineering & Release Workflow

`main` is the **single authoritative Production branch** for `https://helpamart.com`.

## Mandatory Rules for Every Coding Agent

1. **Fetch latest `origin/main` first.** Before editing any code, run `git fetch --all --prune` and check `git log origin/main -n 5 --oneline`.
2. **Work in an isolated branch & worktree.** Branch directly from `origin/main` (e.g., `git worktree add -b feat/<name> ../HELPAAY-<NAME> origin/main`).
3. **Never overwrite another agent's changes.** Inspect `git worktree list` and `git status` before touching shared files.
4. **Never promote an isolated feature Preview directly to Production.** Production releases MUST be built from the integrated and verified `main` branch.
5. **Integrate with latest `main` before release.** Reconcile conflicts manually across `src/App.tsx`, `src/pages/Home.tsx`, `src/components/Navbar.tsx`, `src/components/Footer.tsx`, `src/pages/admin/MentorReview.tsx`, `api/_dashboard.ts`, `api/_emailService.ts`, `api/health.ts`, and `vercel.json` — never resolve blindly with `ours`/`theirs`.
6. **Run full verification before merging:**
   - `npm run lint`
   - `npm run check:api`
   - `npm test` (includes `tests/production-integrity.test.mjs`)
   - `npm run check:secrets`
   - `npm run build`
   - Playwright visual check on affected pages (desktop + mobile)
7. **Preserve critical platform invariants:**
   - Vercel Hobby **12 serverless function limit** (`api/*.ts` excluding `_*.ts`).
   - Primary email provider is **Resend** (`EMAIL_PROVIDER=resend`, sender `Helpamart <hello@helpamart.com>`). Keep Hostinger SMTP paused and never auto-fallback to Hostinger.
   - Authorized Supabase project is **`evprwbxuwrmevnutrfpj`** only. Never reference the retired project.
   - Live Cashfree payments and payouts stay **disabled** unless separately authorized by the owner.
8. **Verify deployed Production, not just HTTP 200.** Confirm `/api/health` reports `project: "evprwbxuwrmevnutrfpj"`, `matched: true`, `publicSchema: true`, `serverSchema: true`, and `emailProvider: "resend"`, and visually confirm the rendered UI.
9. **Never force-push `main`, reset databases, delete branches, or print secrets.**
