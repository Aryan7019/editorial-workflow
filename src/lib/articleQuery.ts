import { Prisma, type ArticleStatus } from "@prisma/client";
import { db } from "./db";
import type { SessionUser } from "./auth";

export type SortField = "updatedAt" | "status" | "publishAt";
export type SortDir = "asc" | "desc";

export type ArticleSearchParams = {
  q?: string;
  sectionId?: string;
  status?: ArticleStatus | "";
  authorId?: string;
  sortBy?: SortField;
  sortDir?: SortDir;
  page?: number;
  pageSize?: number;
};

export type ArticleListItem = {
  id: string;
  title: string;
  status: ArticleStatus;
  publishAt: Date | null;
  publishedAt: Date | null;
  updatedAt: Date;
  sectionId: string;
  sectionName: string;
  authorId: string;
  authorName: string;
};

export type ArticleSearchResult = {
  items: ArticleListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

const VALID_STATUSES = new Set<string>([
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
]);

export function parseArticleSearchParams(
  raw: Record<string, string | string[] | undefined>
): ArticleSearchParams {
  const first = (v: string | string[] | undefined) =>
    Array.isArray(v) ? v[0] : v;

  const q = first(raw.q)?.trim() || "";
  const sectionId = first(raw.sectionId)?.trim() || "";
  const rawStatus = first(raw.status)?.trim() || "";
  const status = VALID_STATUSES.has(rawStatus)
    ? (rawStatus as ArticleStatus)
    : "";
  const authorId = first(raw.authorId)?.trim() || "";

  const rawSortBy = first(raw.sortBy);
  const sortBy: SortField =
    rawSortBy === "status" || rawSortBy === "publishAt"
      ? rawSortBy
      : "updatedAt";

  const sortDir: SortDir = first(raw.sortDir) === "asc" ? "asc" : "desc";

  const parsedPage = Number.parseInt(first(raw.page) || "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const parsedSize = Number.parseInt(first(raw.pageSize) || "10", 10);
  const pageSize =
    Number.isFinite(parsedSize) && parsedSize >= 1 && parsedSize <= 50
      ? parsedSize
      : 10;

  return { q, sectionId, status, authorId, sortBy, sortDir, page, pageSize };
}

export async function findArticles(
  user: SessionUser,
  params: ArticleSearchParams
): Promise<ArticleSearchResult> {
  const requestedPage = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params.pageSize ?? 10));

  const conditions: Prisma.Sql[] = [Prisma.sql`s."isArchived" = false`];

  if (user.role === "WRITER") {
    conditions.push(
      Prisma.sql`EXISTS (
        SELECT 1 FROM "SectionWriter" sw
        WHERE sw."sectionId" = a."sectionId" AND sw."userId" = ${user.id}
      )`
    );
  }

  if (params.q) {
    const pattern = `%${params.q}%`;
    conditions.push(
      Prisma.sql`(a."title" ILIKE ${pattern} OR a."body" ILIKE ${pattern})`
    );
  }

  if (params.sectionId) {
    conditions.push(Prisma.sql`a."sectionId" = ${params.sectionId}`);
  }

  if (params.status) {
    conditions.push(
      Prisma.sql`a."status" = ${params.status}::"ArticleStatus"`
    );
  }

  if (params.authorId) {
    conditions.push(Prisma.sql`a."authorId" = ${params.authorId}`);
  }

  const whereClause = Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`;

  const dir = params.sortDir === "asc" ? Prisma.sql`ASC` : Prisma.sql`DESC`;
  let orderClause: Prisma.Sql;
  if (params.sortBy === "status") {
    orderClause = Prisma.sql`ORDER BY a."status" ${dir}, a."updatedAt" DESC`;
  } else if (params.sortBy === "publishAt") {
    orderClause = Prisma.sql`ORDER BY COALESCE(a."publishedAt", a."publishAt") ${dir} NULLS LAST, a."updatedAt" DESC`;
  } else {
    orderClause = Prisma.sql`ORDER BY a."updatedAt" ${dir}`;
  }

  const countRows = await db.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*)::bigint AS count
    FROM "Article" a
    JOIN "Section" s ON s."id" = a."sectionId"
    ${whereClause}
  `;

  const totalCount = Number(countRows[0]?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * pageSize;

  const items = await db.$queryRaw<ArticleListItem[]>`
    SELECT
      a."id",
      a."title",
      a."status",
      a."publishAt",
      a."publishedAt",
      a."updatedAt",
      a."sectionId",
      s."name" AS "sectionName",
      a."authorId",
      u."name" AS "authorName"
    FROM "Article" a
    JOIN "Section" s ON s."id" = a."sectionId"
    JOIN "User" u ON u."id" = a."authorId"
    ${whereClause}
    ${orderClause}
    LIMIT ${pageSize} OFFSET ${offset}
  `;

  return {
    items,
    totalCount,
    page,
    pageSize,
    totalPages,
  };
}
