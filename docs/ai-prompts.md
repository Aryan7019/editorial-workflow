# AI prompts

The prompts you actually used, in the order you used them, grouped by what you were trying to achieve. For each significant one: what you asked, what you got back, and what you had to correct.

Include at least one prompt that produced something wrong, and what you did about it.

---

## 1. Assignment breakdown and commit plan

### Prompt
"Analyse all requirements in README.md and docs/, then split the work into small incremental commits using Next.js + TypeScript + Prisma + Postgres with a plain UI."

### What you got
A full 10-goal requirement breakdown (highlighting edge cases like self-approval ban, edit-demotion, per-item bulk error reporting, and alert re-appearance) and a 16-commit roadmap across 6 sessions.

### What you corrected
Early commit message examples used formal `feat:`/`chore:` prefixes and the initial setup put app code inside an `editorial-workflow/` subfolder. Switched to simpler everyday commit messages and later moved app files to the repository root so Vercel would auto-detect Next.js without extra Root Directory configuration.

---

## 2. Project setup and session authentication

### Prompt
"Scaffold Next.js with Prisma and Postgres, plus email/password login and session helpers."

### What you got
Next.js 15 App Router skeleton, `prisma/schema.prisma` starter, `.env.example` with `DATABASE_URL` and `SESSION_SECRET`, and `src/lib/auth.ts` with `bcryptjs` and cookie helpers.

### What you corrected
Removed `SESSION_SECRET` from `.env.example` and `.env` and changed `auth.ts` to use opaque random tokens stored in a Postgres `Session` table instead of signed cookies, avoiding extra environment secret configuration.

---

## 3. Database schema, sections, and article workflow

### Prompt
"Design the Prisma schema for users, sections, section assignments, articles, revisions, and immutable timeline events, then implement the state machine and revision flow."

### What you got
`schema.prisma` with `Article`, `ArticleRevision`, `ArticleTimelineEvent`, `scheduleVersion`/`alertDismissedVersion` on `Article`, `src/lib/workflow.ts` (`validateTransition`), section CRUD/archive routes, and revision + timeline endpoints.

### What you corrected
During test preparation, noticed direct-edit checks (`PUBLISHED` block and `APPROVED`/`SCHEDULED` demotion back to `IN_REVIEW`) were duplicated across both `PATCH /api/articles/[id]` and `PATCH /api/articles/[id]/revisions/[revId]`. Extracted `evaluateContentEdit()` into `src/lib/workflow.ts` and covered both paths in unit tests.

---

## 4. Server-side search, bulk actions, dashboard, and overdue alerts

### Prompt
"Add server-side search/filter/sort/pagination, bulk schedule/unpublish with per-article reports, CSV export, dashboard KPIs with an 8-week chart, and overdue alerts with nav badge and dismissal."

### What you got
`src/lib/articleQuery.ts` (parameterized `Prisma.sql`), `/api/articles/bulk`, `/api/articles/export`, `src/lib/dashboard.ts`, `src/lib/alerts.ts`, and `/alerts`.

### What you corrected
Noticed two issues when reviewing and testing against real requests:
1. When transitioning to `SCHEDULED`, `alertDismissedVersion` needed to be explicitly cleared (in addition to incrementing `scheduleVersion`) so both SQL `IS DISTINCT FROM` checks and standard Prisma filters stay consistent.
2. In `articleQuery.ts`, requesting a high page number (e.g. `?page=99`) after narrowing search filters returned empty rows and `"Showing 981–3 of 3"`. Clamped `page` to `totalPages` before running the `LIMIT`/`OFFSET` query.

---

## 5. Seed data and live walkthrough debugging (where something broke)

### Prompt
"Write an idempotent seed script covering all 10 goals, build the app, and run an end-to-end walkthrough against the live server."

### What you got
`prisma/seed.mjs` (5 users, 5 sections including 1 archived, 22 articles, revisions, and timeline events) and an HTTP walkthrough script.

### What you corrected (actual broken output fixed)
1. **Production cookie bug on local HTTP:** `auth.ts` originally set `secure: process.env.NODE_ENV === "production"`, which drops cookies on plain `http://` runs of `next start`. Changed it to check `x-forwarded-proto === "https"` so HTTPS deployments (Vercel) set `Secure` while local HTTP `next start` also works.
2. **Stale `.next` webpack crash in `next dev`:** Running `npm run build` followed by `npm run dev` caused `Cannot find module './607.js'` and `Cannot read properties of undefined (reading 'call')` on `/login` due to mixed `.next/` chunks. Cleared `.next/` and added a `predev` cleanup script in `package.json` so `npm run dev` always starts cleanly.
3. **Seed script count typo:** `seed.mjs` initially logged `21 articles` when it actually created `22` articles; corrected the log message and verified idempotency on re-run.
