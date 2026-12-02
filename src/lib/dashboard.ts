import type { ArticleStatus, Prisma } from "@prisma/client";
import { db } from "./db";
import type { SessionUser } from "./auth";

export type WeeklyBucket = {
  weekStartIso: string;
  label: string;
  count: number;
};

export type DashboardData = {
  kpis: {
    inReview: number;
    scheduledThisWeek: number;
    publishedThisWeek: number;
    openDrafts: number;
  };
  byStatus: Array<{ status: ArticleStatus; count: number }>;
  bySection: Array<{ id: string; name: string; count: number }>;
  weeklyPublished: WeeklyBucket[];
};

const ALL_STATUSES: ArticleStatus[] = [
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
];

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function startOfUtcWeek(date: Date): Date {
  const utcDay = date.getUTCDay(); // 0 = Sun, 1 = Mon ...
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + diffToMonday,
      0,
      0,
      0,
      0
    )
  );
}

export function buildWeeklyBuckets(
  publishedDates: Date[],
  now: Date = new Date()
): WeeklyBucket[] {
  const currentWeekStart = startOfUtcWeek(now);
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const firstWeekStart = new Date(currentWeekStart.getTime() - 7 * weekMs);

  const buckets: WeeklyBucket[] = [];
  for (let i = 0; i < 8; i++) {
    const start = new Date(firstWeekStart.getTime() + i * weekMs);
    buckets.push({
      weekStartIso: start.toISOString().slice(0, 10),
      label: `${MONTHS[start.getUTCMonth()]} ${start.getUTCDate()}`,
      count: 0,
    });
  }

  for (const d of publishedDates) {
    const weekStart = startOfUtcWeek(d);
    const idx = Math.floor(
      (weekStart.getTime() - firstWeekStart.getTime()) / weekMs
    );
    if (idx >= 0 && idx < 8) {
      buckets[idx].count += 1;
    }
  }

  return buckets;
}

export async function getDashboardData(
  user: SessionUser,
  now: Date = new Date()
): Promise<DashboardData> {
  const sectionWhere: Prisma.SectionWhereInput =
    user.role === "EDITOR"
      ? { isArchived: false }
      : {
          isArchived: false,
          writers: { some: { userId: user.id } },
        };

  const articleScope: Prisma.ArticleWhereInput = {
    section: sectionWhere,
  };

  const thisWeekStart = startOfUtcWeek(now);
  const nextWeekStart = new Date(
    thisWeekStart.getTime() + 7 * 24 * 60 * 60 * 1000
  );
  const eightWeeksStart = new Date(
    thisWeekStart.getTime() - 7 * 7 * 24 * 60 * 60 * 1000
  );

  const [
    statusGroups,
    scheduledThisWeek,
    publishedThisWeek,
    sections,
    recentPublished,
  ] = await Promise.all([
    db.article.groupBy({
      by: ["status"],
      where: articleScope,
      _count: { _all: true },
    }),
    db.article.count({
      where: {
        ...articleScope,
        status: "SCHEDULED",
        publishAt: {
          gte: thisWeekStart,
          lt: nextWeekStart,
        },
      },
    }),
    db.article.count({
      where: {
        ...articleScope,
        status: "PUBLISHED",
        publishedAt: {
          gte: thisWeekStart,
          lt: nextWeekStart,
        },
      },
    }),
    db.section.findMany({
      where: sectionWhere,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        _count: { select: { articles: true } },
      },
    }),
    db.article.findMany({
      where: {
        ...articleScope,
        status: "PUBLISHED",
        publishedAt: {
          gte: eightWeeksStart,
          lt: nextWeekStart,
        },
      },
      select: { publishedAt: true },
    }),
  ]);

  const statusMap = new Map<ArticleStatus, number>();
  for (const row of statusGroups) {
    statusMap.set(row.status, row._count._all);
  }

  const byStatus = ALL_STATUSES.map((status) => ({
    status,
    count: statusMap.get(status) ?? 0,
  }));

  const bySection = sections.map((s) => ({
    id: s.id,
    name: s.name,
    count: s._count.articles,
  }));

  const publishedDates = recentPublished
    .map((r) => r.publishedAt)
    .filter((d): d is Date => d !== null);

  return {
    kpis: {
      inReview: statusMap.get("IN_REVIEW") ?? 0,
      scheduledThisWeek,
      publishedThisWeek,
      openDrafts: statusMap.get("DRAFT") ?? 0,
    },
    byStatus,
    bySection,
    weeklyPublished: buildWeeklyBuckets(publishedDates, now),
  };
}
