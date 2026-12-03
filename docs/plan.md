# Plan

## How the work is split into sessions

Total budget is ~12 hours split across 6 focused sessions (~2 hours each):

1. **Session 1 (~1.5h) — Setup & Schema:** Repo setup, Next.js + Prisma + Neon Postgres setup, full DB schema, and initial schema docs.
2. **Session 2 (~1.5h) — Auth, Roles & Sections:** Login/logout with DB sessions, server-side role guards, section CRUD + archive/restore, writer assignments, and writer "My Sections" / "My Articles" views.
3. **Session 3 (~2.5h) — Article Lifecycle, Revisions & Timeline:** Article CRUD, strict state machine (`Draft -> In Review -> Approved -> Scheduled -> Published`), no self-approval, edit-demotion, revision flow for published articles, and append-only timeline + comments.
4. **Session 4 (~2h) — Tests, Search, Bulk Actions & CSV:** Unit tests for workflow/permissions, server-side search/filter/sort/pagination, bulk schedule/unpublish with per-item reporting, and CSV calendar export.
5. **Session 5 (~1.5h) — Dashboard & Overdue Alerts:** Headline KPIs, status/section breakdowns, 8-week published chart, overdue scheduled alerts, nav count badge, and versioned dismissal.
6. **Session 6 (~1.5h) — Seed, Walkthrough & Documentation:** Realistic seed script, live end-to-end QA across both roles, bug fixes, and finishing all docs + `SUBMISSION.md`.

## Order of building and why

1. **Database schema & auth first:** Every rule in the brief depends on knowing who the user is, what role they hold, and which sections a writer belongs to. Getting the tables and permission checks right early avoided rewriting endpoints later.
2. **State machine & timeline before search/dashboard:** Once articles, revisions, and timeline events enforced all lifecycle rules in one shared `validateTransition` module, bulk actions, dashboard stats, and overdue alerts all worked against consistent data.
3. **Tests right after core workflow:** Testing transitions and permissions before building bulk actions ensured bulk schedule/unpublish reused the exact same validated transition logic.
4. **UI kept plain throughout:** Using simple HTML tables, forms, and basic CSS kept the time focused on server rules and correctness rather than styling.

## Estimated vs actual time

- Session 1 (Setup & Schema): Estimated 2.0h | Actual: ~1.5h
- Session 2 (Auth & Sections): Estimated 2.0h | Actual: ~1.5h
- Session 3 (Workflow, Revisions & Timeline): Estimated 2.5h | Actual: ~2.5h
- Session 4 (Tests, Search, Bulk & CSV): Estimated 2.0h | Actual: ~2.0h
- Session 5 (Dashboard & Alerts): Estimated 2.0h | Actual: ~1.5h
- Session 6 (Seed, QA & Docs): Estimated 1.5h | Actual: ~1.5h
- **Total:** ~10.5 hours

## What was cut when running short

- All optional stretch ideas from `README.md` (inline passage comments, visual diffs, public preview links, reading time, second-approver sections, etc.) were deliberately left out to keep the 10 required goals clean, tested, and within the 12-hour budget.
