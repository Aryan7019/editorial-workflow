# Plan

## How the work is split into sessions

Total budget is ~12 hours split across 6 focused sessions (~2 hours each):

1. **Session 1 (~2h) — Setup & Schema:** Repo setup, Next.js + Prisma + Neon Postgres setup, full DB schema, and initial schema docs.
2. **Session 2 (~2h) — Auth, Roles & Sections:** Login/logout with DB sessions, server-side role guards, section CRUD + archive/restore, writer assignments, and writer "My Sections" / "My Articles" views.
3. **Session 3 (~2.5h) — Article Lifecycle, Revisions & Timeline:** Article CRUD, strict state machine (`Draft -> In Review -> Approved -> Scheduled -> Published`), no self-approval, edit-demotion, revision flow for published articles, and append-only timeline + comments.
4. **Session 4 (~2h) — Tests, Search, Bulk Actions & CSV:** Unit tests for workflow/permissions, server-side search/filter/sort/pagination, bulk schedule/unpublish with per-item reporting, and CSV calendar export.
5. **Session 5 (~2h) — Dashboard & Overdue Alerts:** Headline KPIs, status/section breakdowns, 8-week published chart, overdue scheduled alerts, nav count badge, and versioned dismissal.
6. **Session 6 (~1.5h) — Seed, Walkthrough & Deployment:** Realistic seed script, manual QA across both roles, bug fixes, Vercel deployment, and finishing all docs + `SUBMISSION.md`.

## Order of building and why

1. **Database schema & auth first:** Every rule in the brief depends on knowing who the user is, what role they hold, and which sections a writer belongs to. Getting the tables and permission checks right early avoids rewriting endpoints later.
2. **State machine & timeline before search/dashboard:** Once articles, revisions, and timeline events enforce all lifecycle rules in one place, search, bulk actions, dashboard stats, and overdue alerts all read from clean, consistent data.
3. **Tests right after core workflow:** Testing transitions and permissions before building bulk actions ensures bulk schedule/unpublish reuses the exact same validated transition code.
4. **UI kept plain throughout:** Using simple HTML tables, forms, and basic CSS keeps time focused on correctness rather than styling.

## Estimated vs actual time

*(Updated as sessions finish)*

- Session 1 (Setup & Schema): Estimated 2.0h | Actual: in progress
- Session 2 (Auth & Sections): Estimated 2.0h | Actual: pending
- Session 3 (Workflow, Revisions & Timeline): Estimated 2.5h | Actual: pending
- Session 4 (Tests, Search, Bulk & CSV): Estimated 2.0h | Actual: pending
- Session 5 (Dashboard & Alerts): Estimated 2.0h | Actual: pending
- Session 6 (Seed, QA & Deploy): Estimated 1.5h | Actual: pending

## What was cut when running short

- All optional stretch ideas from `README.md` (inline passage comments, visual diffs, public preview links, reading time, second-approver sections, etc.) were deliberately left out to stay within the 12-hour budget and finish all 10 required goals solidly.
