import { Prisma, type ArticleStatus } from "@prisma/client";
import { db } from "./db";
import type { SessionUser } from "./auth";

export type OverdueAlertItem = {
  id: string;
  title: string;
  publishAt: Date;
  scheduleVersion: number;
  sectionId: string;
  sectionName: string;
  authorId: string;
  authorName: string;
};

export function isArticleOverdue(
  article: {
    status: ArticleStatus;
    publishAt: Date | null;
    scheduleVersion: number;
    alertDismissedVersion: number | null;
  },
  now: Date = new Date()
): boolean {
  if (article.status !== "SCHEDULED" || !article.publishAt) {
    return false;
  }
  if (article.publishAt.getTime() > now.getTime()) {
    return false;
  }
  return article.alertDismissedVersion !== article.scheduleVersion;
}

function buildOverdueConditions(user: SessionUser, now: Date): Prisma.Sql {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`s."isArchived" = false`,
    Prisma.sql`a."status" = 'SCHEDULED'::"ArticleStatus"`,
    Prisma.sql`a."publishAt" IS NOT NULL`,
    Prisma.sql`a."publishAt" <= ${now}`,
    Prisma.sql`a."alertDismissedVersion" IS DISTINCT FROM a."scheduleVersion"`,
  ];

  if (user.role === "WRITER") {
    conditions.push(
      Prisma.sql`EXISTS (
        SELECT 1 FROM "SectionWriter" sw
        WHERE sw."sectionId" = a."sectionId" AND sw."userId" = ${user.id}
      )`
    );
  }

  return Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`;
}

export async function getOverdueAlertCount(
  user: SessionUser,
  now: Date = new Date()
): Promise<number> {
  const whereClause = buildOverdueConditions(user, now);
  const rows = await db.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*)::bigint AS count
    FROM "Article" a
    JOIN "Section" s ON s."id" = a."sectionId"
    ${whereClause}
  `;
  return Number(rows[0]?.count ?? 0);
}

export async function getOverdueAlerts(
  user: SessionUser,
  now: Date = new Date()
): Promise<OverdueAlertItem[]> {
  const whereClause = buildOverdueConditions(user, now);
  return db.$queryRaw<OverdueAlertItem[]>`
    SELECT
      a."id",
      a."title",
      a."publishAt",
      a."scheduleVersion",
      a."sectionId",
      s."name" AS "sectionName",
      a."authorId",
      u."name" AS "authorName"
    FROM "Article" a
    JOIN "Section" s ON s."id" = a."sectionId"
    JOIN "User" u ON u."id" = a."authorId"
    ${whereClause}
    ORDER BY a."publishAt" ASC
  `;
}
