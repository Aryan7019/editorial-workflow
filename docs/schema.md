# Schema

## Tables, columns, and types

- **`User`**
  - `id` (`String`, cuid PK)
  - `email` (`String`, unique)
  - `name` (`String`)
  - `passwordHash` (`String`)
  - `role` (`UserRole`: `EDITOR` | `WRITER`)
  - `createdAt` (`DateTime`)
- **`Session`**
  - `id` (`String`, cuid PK)
  - `token` (`String`, unique)
  - `userId` (`String`, FK -> `User.id`)
  - `expiresAt` (`DateTime`)
  - `createdAt` (`DateTime`)
- **`Section`**
  - `id` (`String`, cuid PK)
  - `name` (`String`, unique)
  - `description` (`String`)
  - `owningEditorId` (`String`, FK -> `User.id`)
  - `isArchived` (`Boolean`, default `false`)
  - `createdAt`, `updatedAt` (`DateTime`)
- **`SectionWriter`** (join table)
  - `sectionId` (`String`, FK -> `Section.id`)
  - `userId` (`String`, FK -> `User.id`)
  - `assignedAt` (`DateTime`)
  - Composite PK: `(sectionId, userId)`
- **`Article`**
  - `id` (`String`, cuid PK)
  - `sectionId` (`String`, FK -> `Section.id`)
  - `authorId` (`String`, FK -> `User.id`)
  - `title` (`String`)
  - `body` (`String`)
  - `status` (`ArticleStatus`: `DRAFT` | `IN_REVIEW` | `APPROVED` | `SCHEDULED` | `PUBLISHED`)
  - `publishAt` (`DateTime?`) — target scheduled publish timestamp
  - `publishedAt` (`DateTime?`) — actual timestamp when the article went live
  - `scheduleVersion` (`Int`, default `0`) — increments on every transition to `SCHEDULED`
  - `alertDismissedVersion` (`Int?`) — matches `scheduleVersion` when an overdue alert is dismissed
  - `createdAt`, `updatedAt` (`DateTime`)
- **`ArticleRevision`**
  - `id` (`String`, cuid PK)
  - `articleId` (`String`, FK -> `Article.id`)
  - `revisionNumber` (`Int`, unique per `articleId`)
  - `authorId` (`String`, FK -> `User.id`)
  - `title`, `body` (`String`)
  - `status` (`ArticleStatus`, default `DRAFT`)
  - `publishAt`, `publishedAt` (`DateTime?`)
  - `createdAt`, `updatedAt` (`DateTime`)
- **`ArticleTimelineEvent`** (append-only)
  - `id` (`String`, cuid PK)
  - `articleId` (`String`, FK -> `Article.id`)
  - `actorId` (`String`, FK -> `User.id`)
  - `eventType` (`TimelineEventType`)
  - `oldStatus`, `newStatus` (`ArticleStatus?`)
  - `revisionId` (`String?`, FK -> `ArticleRevision.id`)
  - `comment` (`String?`), `note` (`String?`)
  - `createdAt` (`DateTime`)

## Relationships (1:N vs M:N)

- **One-to-many (1:N):**
  - `User` -> `Session` (one user can have multiple active login sessions).
  - `User` -> `Section` via `owningEditorId` (one editor owns many sections; each section has one owning editor).
  - `Section` -> `Article` (one section has many articles; each article belongs to exactly one section).
  - `User` -> `Article` via `authorId` (one author writes many articles).
  - `Article` -> `ArticleRevision` (one published article can have multiple sequential/draft revisions).
  - `Article` -> `ArticleTimelineEvent` (one article has many immutable log events).
- **Many-to-many (M:N):**
  - `Section` <-> `User` through `SectionWriter`: a section can have many assigned writers, and a writer can be assigned to many sections.

## Database vs application constraints (and why)

- **Enforced in the database:**
  - Uniqueness (`User.email`, `Session.token`, `Section.name`, `SectionWriter(sectionId, userId)`, `ArticleRevision(articleId, revisionNumber)`).
  - Foreign keys and cascading deletes (`Session`, `SectionWriter`, `ArticleRevision`, `ArticleTimelineEvent`).
  - Enum domains (`UserRole`, `ArticleStatus`, `TimelineEventType`) so invalid status strings cannot land in storage.
  - Non-null required fields (`title`, `body`, `authorId`, `sectionId`).
- **Enforced in application code:**
  - Role permissions (e.g., writers can only create articles in sections they are assigned to; only editors can approve/schedule/publish/archive).
  - Lifecycle rules: `authorId !== approverId` (no self-approval), future timestamp check on `SCHEDULED`, automatic return to `IN_REVIEW` when editing `APPROVED`/`SCHEDULED` content, and blocking direct edits on `PUBLISHED` articles.
  - Immutability of `ArticleTimelineEvent` (no `update`/`delete` queries or routes exposed).
  - **Why draw the line here:** Referential integrity and structural invariants belong in Postgres so bad rows can't exist regardless of caller; actor-dependent workflow rules depend on the authenticated user and request context, which are much clearer and easier to test with descriptive error messages in TypeScript service functions than in SQL triggers.

## What was deliberately denormalised

- **`Article.title` and `Article.body` alongside `ArticleRevision`:** Instead of keeping `Article` as a thin pointer (`liveRevisionId`) where every read/search query has to join the latest published revision, `Article` always holds the current live/working `title` and `body`. When a revision reaches `PUBLISHED`, its `title` and `body` are copied onto `Article` inside a transaction. This keeps search (`title` + `body`), listing, and dashboard queries simple and fast without extra joins.
- **`Article.scheduleVersion` and `Article.alertDismissedVersion`:** Instead of a separate `AlertDismissals` history table, storing the current cycle integer and the dismissed cycle integer directly on `Article` handles alert dismissal and re-appearance in one row check (`alertDismissedVersion != scheduleVersion`).

## What would break first at 100x the data

1. **Text search with `ILIKE '%query%'`:** At 100x articles, substring `ILIKE` on `title` and `body` will trigger sequential table scans and slow down the finder endpoint. Replacing that with a PostgreSQL `tsvector` GIN index (full-text search) would be the first fix.
2. **`Session` table bloat:** Without a cleanup job for expired sessions, the `Session` table will keep growing indefinitely. Adding periodic cleanup or moving to signed stateless tokens / Redis would be needed.
3. **Dashboard aggregation queries:** Counting statuses/sections and grouping 8 weeks of published articles on every page load will slow down as rows grow; adding a partial index on `publishedAt` or caching dashboard counts for 30–60 seconds would help.
