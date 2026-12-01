# Editorial Workflow App

## Local setup

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Push schema to PostgreSQL and generate Prisma client:
   ```bash
   npm run db:push
   ```
4. Start the dev server:
   ```bash
   npm run dev
   ```
