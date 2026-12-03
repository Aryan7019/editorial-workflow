# Submission

Fill this in and commit it. This is the first file we open.

## Links

- **GitHub repository:** https://github.com/Aryan7019/editorial-workflow
- **Live application:** <paste your Vercel URL here after deploying>

## Notes for the reviewer

- **Cold start:** Neon's free-tier PostgreSQL instance can pause when idle, so the very first page load or sign-in may take a couple of seconds to wake up.
- **Scheduled articles:** Scheduled pieces do not auto-publish on a background cron job; an editor triggers publishing explicitly (or sees overdue scheduled items in **Alerts** once their `publishAt` time passes).
- **Local run:** `npm install && npx prisma db push && npm run db:seed && npm run dev` (requires `DATABASE_URL` in `.env`).

## Demo credentials

All seeded accounts use password `Newsroom123!`.

| Role | Email | Password |
|------|-------|----------|
| Editor (Maya Lin) | `maya@newsroom.dev` | `Newsroom123!` |
| Editor (Devon Brooks — for cross-approving Maya's piece) | `devon@newsroom.dev` | `Newsroom123!` |
| Writer (Alex Rivera — Politics, Tech, Opinion) | `alex@newsroom.dev` | `Newsroom123!` |
| Writer (Priya Nair — Politics, Culture) | `priya@newsroom.dev` | `Newsroom123!` |
| Writer (Sam Ortiz — Culture, Tech) | `sam@newsroom.dev` | `Newsroom123!` |

## Stack

| Layer | What you used | Why |
|-------|---------------|-----|
| Frontend | Next.js 15 (App Router), React 19, plain CSS | Single codebase, fast server-rendered pages, simple UI without styling overhead |
| Backend | Next.js Route Handlers + TypeScript + Prisma 6 | Server-enforced auth/workflow rules in the same repo with shared validation logic |
| Database | PostgreSQL (Neon) | Relational constraints, transactions, and parameterized SQL search/sorting |
| Hosting | Vercel + Neon | Zero-config Next.js deployment from GitHub and free managed Postgres |

## Goal checklist

Mark each honestly. Partial is fine — say what is partial.

| # | Goal | Status | Notes |
|---|------|--------|-------|
| 1 | Accounts and roles | Done | Email/password login (`bcryptjs` + DB sessions), editor/writer roles enforced on all APIs and pages |
| 2 | Sections | Done | Create, edit, archive, and restore sections; archived sections hidden from default views without deleting data |
| 3 | Articles inside sections | Done | One section per article; writers edit own, editors edit any; section detail lists articles |
| 4 | Article lifecycle with rules | Done | Strict state machine, no self-approval (even for editors), edit-demotion on Approved/Scheduled, revisions for Published |
| 5 | Section assignments | Done | One owning editor + M:N writer assignments; `/sections` ("My Assigned Sections") and `/my-articles` for writers |
| 6 | Finding articles | Done | Server-side search (`title` + `body`), filters (`section`, `status`, `author`), sorting (`updatedAt`, `status`, `publishAt`), pagination + total count |
| 7 | Bulk actions & CSV export | Done | Multi-select bulk schedule/unpublish with per-article success/rejection reasons + `/api/articles/export` CSV calendar |
| 8 | Dashboard | Done | 4 headline KPIs, status & section breakdowns, and 8-week published bar chart |
| 9 | Immutable timeline | Done | Append-only audit log (creation, status changes, revisions opened/published, comments) with no edit/delete endpoints |
| 10 | Overdue publish alerts | Done | Overdue detection, nav count badge, `/alerts` actions, and versioned dismissal so re-scheduled overdue items reappear |

## How much time did you actually spend?

About 10.5 hours spread across 6 sessions over three days (Dec 1–3, 2026), including documentation, unit tests, seeding, and end-to-end verification.

## What would you do next, with another 12 hours?

1. Add a PostgreSQL `tsvector` GIN index on `Article(title, body)` so search scales beyond substring `ILIKE`.
2. Add API integration tests (hitting a test Postgres database in CI) alongside the existing Vitest unit tests.
3. Add a visual side-by-side diff view when reviewing revisions and a weekly calendar view for scheduled articles.

## What are you least happy with in this codebase, and why?

1. **Repeated visibility predicates in raw SQL:** Both `src/lib/articleQuery.ts` and `src/lib/alerts.ts` build `Prisma.sql` `EXISTS` checks for writer section scoping instead of sharing a single SQL fragment helper.
2. **Test coverage shape:** Pure domain logic (state transitions, permissions, CSV escaping, 8-week bucketing, overdue logic) has Vitest unit coverage (20 tests), while end-to-end API routes and SSR pages were verified via a scripted walkthrough against a live server rather than a committed integration suite.
3. **No expired session cleanup:** Login creates rows in `Session` and expired sessions are deleted lazily when read, so a background cleanup task would eventually be needed in production.
