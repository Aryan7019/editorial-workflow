# Decisions

Log the decisions that actually shaped this codebase — the ones where a real alternative existed and
you picked one. At least five entries. For each: what you chose, what you rejected, and why. At least
one entry must be a decision you later reversed — say what changed your mind. It can be any entry
below, not necessarily the last one; add a **Later reversed:** line to whichever one it is.

## Decision 1 — Session handling

- **Chose:** Signed/secret-backed session configuration initially (`SESSION_SECRET` in `.env.example` during Commit 2).
- **Rejected (initially):** Database-backed session storage.
- **Why (initially):** Stateless cookies avoid a database lookup on every request.
- **Later reversed:** Before Commit 3, switched to opaque random session tokens stored in a `Session` Postgres table and sent in an `httpOnly` cookie. Keeping `SESSION_SECRET` added extra environment configuration on both local setup and Vercel, and DB-backed sessions allow immediate server-side logout/revocation while already querying the user's current role on each request.

## Decision 2 — Section archiving

- **Chose:** A soft-archive boolean (`Section.isArchived`) that excludes archived sections from default queries and writer views while leaving all articles and timeline events untouched.
- **Rejected:** Deleting sections (or forcing editors to reassign/delete articles first) or moving articles to a catch-all "Archived" section.
- **Why:** Goal 2 explicitly requires archiving to hide sections without destroying data or articles, and Goal 9 requires preserving article history. Keeping `isArchived` on `Section` lets editors view and restore a section later with all assignments and articles intact.

## Decision 3 — Published revisions model

- **Chose:** Keep live `title` and `body` directly on `Article`, allow at most one open (non-`PUBLISHED`) `ArticleRevision` at a time, and copy the revision's `title` and `body` onto `Article` atomically inside a transaction when that revision reaches `PUBLISHED`.
- **Rejected:** Storing all content exclusively in `ArticleRevision` (even for initial drafts) and having `Article` point to a `liveRevisionId`.
- **Why:** Pre-publish articles don't need revision overhead, and keeping the current live text on `Article` makes search, filtering, and listing queries direct with no extra joins. Limiting to one active revision at a time prevents two competing edits from overwriting each other.

## Decision 4 — Overdue alert dismissal tracking

- **Chose:** Track a `scheduleVersion` integer on `Article` (incremented every time the article enters `SCHEDULED`) alongside `alertDismissedVersion`, and consider an alert active when `alertDismissedVersion IS DISTINCT FROM scheduleVersion`.
- **Rejected:** Storing a single `alertDismissed: boolean` flag on `Article`, or building a separate `AlertDismissals` table.
- **Why:** A plain boolean breaks Goal 10 because once dismissed, unpublishing and rescheduling the article would keep the alert hidden if the new publish time also passed. Versioning each schedule cycle on `Article` resets the alert automatically on re-schedule without adding an extra table.

## Decision 5 — Parameterized SQL for article finder vs Prisma `findMany`

- **Chose:** Parameterized `Prisma.sql` queries in `src/lib/articleQuery.ts` for `/api/articles` and `/articles`.
- **Rejected:** Using Prisma's `db.article.findMany()` with multi-column `orderBy` or fetching rows into Node to sort/filter.
- **Why:** Goal 6 requires server-side sorting by publish time, which lives in `publishAt` for `SCHEDULED` articles and `publishedAt` for `PUBLISHED` articles. Writing one parameterized SQL query lets Postgres sort cleanly by `COALESCE("publishedAt", "publishAt") NULLS LAST`, run `COUNT(*)`, and paginate with `LIMIT`/`OFFSET` in one place.

## Decision 6 — Repository layout (subfolder vs root)

- **Chose (initially):** Putting the Next.js app inside an `editorial-workflow/` subfolder underneath the assignment root (`README.md`, `SUBMISSION.md`, `docs/`).
- **Rejected (initially):** Placing `package.json`, `prisma/`, and `src/` directly at the repository root.
- **Why (initially):** Kept the starter assignment files visually separated from the application code.
- **Later reversed:** In Commit `1c63738`, moved all app files up to the repository root alongside `docs/` and `SUBMISSION.md` so cloning and running `npm install` works directly from root and Vercel auto-detects Next.js without setting a custom Root Directory.
