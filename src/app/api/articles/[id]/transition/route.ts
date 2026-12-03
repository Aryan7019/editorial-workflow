import { NextResponse } from "next/server";
import type { ArticleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { canViewArticle } from "@/lib/permissions";
import { validateTransition } from "@/lib/workflow";

const VALID_STATUSES = new Set<ArticleStatus>([
  "DRAFT",
  "IN_REVIEW",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  let body: { targetStatus?: unknown; publishAt?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const targetStatus =
    typeof body.targetStatus === "string"
      ? (body.targetStatus as ArticleStatus)
      : null;

  if (!targetStatus || !VALID_STATUSES.has(targetStatus)) {
    return NextResponse.json(
      { error: "Invalid targetStatus." },
      { status: 400 }
    );
  }

  const article = await db.article.findUnique({
    where: { id },
    include: {
      section: { select: { id: true, isArchived: true } },
    },
  });

  if (!article) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  const canView = await canViewArticle(user, article);
  if (!canView) {
    return NextResponse.json(
      { error: "You do not have access to this article." },
      { status: 403 }
    );
  }

  if (user.role === "WRITER" && article.section.isArchived) {
    return NextResponse.json(
      { error: "Cannot change status of an article in an archived section." },
      { status: 403 }
    );
  }

  let parsedPublishAt: Date | null = null;
  if (typeof body.publishAt === "string" && body.publishAt.trim()) {
    parsedPublishAt = new Date(body.publishAt);
  }

  const check = validateTransition({
    currentStatus: article.status,
    targetStatus,
    authorId: article.authorId,
    actor: user,
    publishAt: parsedPublishAt,
  });

  if (!check.ok) {
    return NextResponse.json(
      { error: check.error },
      { status: check.statusCode }
    );
  }

  const updated = await db.$transaction(async (tx) => {
    const next = await tx.article.update({
      where: { id: article.id },
      data: {
        status: targetStatus,
        publishAt: check.nextPublishAt,
        publishedAt: check.nextPublishedAt,
        ...(targetStatus === "SCHEDULED"
          ? {
              scheduleVersion: { increment: 1 },
              alertDismissedVersion: null,
            }
          : {}),
      },
    });

    await tx.articleTimelineEvent.create({
      data: {
        articleId: article.id,
        actorId: user.id,
        eventType: "STATUS_CHANGED",
        oldStatus: article.status,
        newStatus: targetStatus,
        note:
          targetStatus === "SCHEDULED" && check.nextPublishAt
            ? `Scheduled for ${check.nextPublishAt.toISOString()}`
            : null,
      },
    });

    return next;
  });

  return NextResponse.json({ article: updated });
}
