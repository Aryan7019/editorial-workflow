# AI prompts

The prompts you actually used, in the order you used them, grouped by what you were trying to achieve. For each significant one: what you asked, what you got back, and what you had to correct.

Include at least one prompt that produced something wrong, and what you did about it.

---

## 1. Understanding the assignment and planning commits

### Prompt
"First read README.md and everything in docs, then tell me step by step how to build this. Split the whole work into small commits using Next.js and Postgres, and keep the UI simple and plain."

### What you got
A breakdown of all 10 goals, edge cases to watch out for (like blocking self-approval, resetting approved articles on edit, and per-item bulk results), and a 16-commit plan.

### What you corrected
The first plan used formal commit names (`feat:`, `chore:`) and started with the app inside an `editorial-workflow/` subfolder. Changed commit messages to plain normal text and later moved all app files up to the repo root so Vercel detects Next.js automatically without extra settings.

---

## 2. Project setup and login

### Prompt
"Set up Next.js with Prisma and Postgres, and add email/password login with editor and writer roles."

### What you got
A working Next.js App Router setup, `.env.example` with `DATABASE_URL` and `SESSION_SECRET`, and login/logout routes using cookies and `bcryptjs`.

### What you corrected
`SESSION_SECRET` wasn't really needed and added an extra env variable to manage. Removed `SESSION_SECRET` from `.env` and `.env.example`, and switched to storing random session tokens in a `Session` table in Postgres instead.

---

## 3. Database schema, sections, and article workflow

### Prompt
"Create the database tables for sections, writer assignments, articles, revisions, and timeline events. Then build the article status flow so writers can submit drafts, editors can approve/schedule/publish, and nobody can approve their own article."

### What you got
The Prisma schema, section pages with archive/restore and writer assignment, the `validateTransition` rules, revision support for published articles, and the append-only timeline with comments.

### What you corrected
While writing unit tests, noticed the same checks for blocking edits on published articles and sending edited `Approved`/`Scheduled` articles back to `In Review` were copy-pasted in both the article edit route and the revision edit route. Pulled that logic into one shared `evaluateContentEdit` function in `src/lib/workflow.ts` and tested it.

---

## 4. Search, bulk actions, dashboard, and overdue alerts

### Prompt
"Add server-side article search with filters, sorting, and pagination, plus bulk schedule/unpublish with per-article errors, CSV download, the dashboard with an 8-week chart, and overdue publish alerts with a navbar badge."

### What you got
All of those endpoints and pages (`articleQuery.ts`, bulk/export APIs, `dashboard.ts`, `alerts.ts`, and `/alerts`).

### What you corrected
Two small fixes came up here:
1. When an article was scheduled again, `alertDismissedVersion` needed to be cleared alongside incrementing `scheduleVersion` so dismissed alerts cleanly reset for the new schedule cycle.
2. In `articleQuery.ts`, if someone was on `?page=99` and filtered down to 3 results, it showed empty rows and `"Showing 981–3 of 3"`. Clamped the requested page number to `totalPages` before running the SQL query.

---

## 5. Seed data and testing the running app (things that broke)

### Prompt
"Write a seed script with demo editors, writers, sections, articles, overdue items, and 8 weeks of published posts, then test the whole app on a running server and fix any errors."

### What you got
`prisma/seed.mjs` and an end-to-end test run against a local production server connected to Neon.

### What you corrected
Three real issues showed up and had to be fixed:
1. **Cookies dropped over local HTTP:** `auth.ts` set `secure: true` whenever `NODE_ENV === "production"`, which breaks login cookies when running `next start` locally on `http://`. Changed it to check the `x-forwarded-proto === "https"` header instead, so it stays `secure` on Vercel HTTPS while still working locally.
2. **`next dev` crashed on `/login` (`Cannot find module './607.js'`):** Running `npm run dev` right after `npm run build` mixed old production chunks inside `.next/` with dev chunks. Deleted `.next/` and added a `predev` script in `package.json` to clear `.next` automatically before starting dev.
3. **Wrong count in seed log:** `seed.mjs` printed `21 articles` even though it inserted `22` articles. Fixed the log text and tested that running the seed script twice skips cleanly instead of duplicating rows.
