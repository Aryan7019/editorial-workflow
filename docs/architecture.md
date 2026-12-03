# Architecture

## Moving pieces and how they talk to each other

The application is a single Next.js (App Router) codebase backed by PostgreSQL:

- **UI (Server + Client Components under `src/app/` and `src/components/`):**
  - Pages (`src/app/**/page.tsx`) are dynamic Server Components that check the session cookie via `requirePageUser()`, query Postgres directly through Prisma or `src/lib/*` helpers, and render HTML.
  - Interactive flows (login, section editing/writer assignment, article editing, workflow transitions, revisions, timeline comments, bulk actions, alert dismissal) use small Client Components that send `fetch()` JSON requests to Next.js Route Handlers and call `router.refresh()` to re-render server data.
- **API Route Handlers (`src/app/api/**/route.ts`):**
  - Validate the authenticated user (`requireApiUser` / `requireApiEditor`), enforce permissions (`src/lib/permissions.ts`) and workflow rules (`src/lib/workflow.ts`), run database writes inside Prisma transactions (`src/lib/db.ts`), and return JSON (or `text/csv` for `/api/articles/export`).
- **Domain Helpers (`src/lib/`):**
  - `auth.ts` — `bcryptjs` password checks, opaque DB session tokens, `httpOnly` cookie management.
  - `permissions.ts` — section creation, article view, and article edit checks.
  - `workflow.ts` — pure state transition validator (`validateTransition`) and content-edit demotion check (`evaluateContentEdit`).
  - `articleQuery.ts` — parameterized Postgres search, filter, sort, and pagination queries.
  - `dashboard.ts` — KPI aggregations, status/section breakdowns, and 8-week UTC bucketing.
  - `alerts.ts` — overdue scheduled detection and versioned dismissal queries.
  - `csv.ts` — RFC-4180 CSV escaping for calendar exports.
- **PostgreSQL (`prisma/schema.prisma`):**
  - Stores users, sessions, sections, section-writer assignments, articles, revisions, and the append-only timeline.

## Where each piece runs

- **Browser:** Renders plain CSS/HTML UI and runs lightweight React client handlers for forms, bulk selection checkboxes, and action buttons.
- **Vercel (Node.js serverless runtime):** Runs Next.js SSR pages, API route handlers, authentication checks, and Prisma queries.
- **Neon (managed PostgreSQL):** Hosts the database in `ap-southeast-1`, accessed over TLS via `DATABASE_URL`.

## End-to-end request path: Approving an article

1. An editor opens `/articles/[id]` (`src/app/articles/[id]/page.tsx`) and clicks **Approve article** in `ArticleWorkflowActions`.
2. The browser sends `POST /api/articles/[id]/transition` with `{ targetStatus: "APPROVED" }` and the `newsroom_session` HTTP-only cookie.
3. `requireApiUser()` in `src/lib/auth.ts` looks up the token in the `Session` table, confirms it hasn't expired, and returns the `SessionUser`.
4. The handler loads the article + its section from Postgres and calls `canViewArticle()` to confirm visibility.
5. `validateTransition()` in `src/lib/workflow.ts` checks:
   - Current status is `IN_REVIEW` and target is `APPROVED`.
   - `actor.role === "EDITOR"`.
   - `actor.id !== article.authorId` (blocks self-approval even for editors).
6. Inside `db.$transaction()`, Prisma updates `Article.status` to `APPROVED` and inserts a `STATUS_CHANGED` row (`IN_REVIEW -> APPROVED`, `actorId`) into `ArticleTimelineEvent`.
7. The API returns `200 OK` with `{ article }`; the client runs `router.refresh()`, causing the Server Component to re-query the article and its timeline so the new status, scheduling controls, and audit log entry appear immediately.

## What was decided not to build (and why)

- **Background auto-publisher cron:** A `Scheduled` article does not auto-transition to `Published` in the background. Publishing remains an explicit editor action so overdue scheduled articles stay visible in `/alerts` as required by Goal 10 and require no external cron worker on free-tier hosting.
- **Rich-text editor / file uploads:** Articles use plain text titles and bodies so effort stayed on server-side workflow correctness, revisions, search, and tests within the ~12-hour budget.
- **Email / Slack notifications and optional stretch ideas:** Passage-level comments, visual diffs, public preview links, second-approver sections, and payment tracking were left out to keep the 10 core goals solid.
