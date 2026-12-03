import { NextResponse } from "next/server";
import type { ArticleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireApiEditor } from "@/lib/auth";
import { validateTransition } from "@/lib/workflow";

type BulkResultItem = {
  articleId: string;
  title: string;
  ok: boolean;
  reason?: string;
};

export async function POST(request: Request) {
  const auth = await requireApiEditor();
  if (auth.error) return auth.error;
  const { user } = auth;

  let body: { articleIds?: unknown; action?: unknown; publishAt?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawIds = Array.isArray(body.articleIds) ? body.articleIds : [];
  const articleIds = Array.from(
    new Set(
      rawIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    )
  );

  if (articleIds.length === 0) {
    return NextResponse.json(
      { error: "Select at least one article." },
      { status: 400 }
    );
  }

  const action = body.action === "schedule" || body.action === "unpublish" ? body.action : null;
  if (!action) {
    return NextResponse.json(
      { error: "Action must be 'schedule' or 'unpublish'." },
      { status: 400 }
    );
  }

  let parsedPublishAt: Date | null = null;
  if (action === "schedule") {
    if (typeof body.publishAt !== "string" || !body.publishAt.trim()) {
      return NextResponse.json(
        { error: "A future publish time is required for bulk scheduling." },
        { status: 400 }
      );
    }
    parsedPublishAt = new Date(body.publishAt);
    if (
      Number.isNaN(parsedPublishAt.getTime()) ||
      parsedPublishAt.getTime() <= Date.now()
    ) {
      return NextResponse.json(
        { error: "Scheduled publish time must be in the future." },
        { status: 400 }
      );
    }
  }

  const targetStatus: ArticleStatus =
    action === "schedule" ? "SCHEDULED" : "APPROVED";

  const articles = await db.article.findMany({
    where: { id: { in: articleIds } },
    select: {
      id: true,
      title: true,
      status: true,
      authorId: true,
    },
  });

  const byId = new Map(articles.map((a) => [a.id, a]));
  const results: BulkResultItem[] = [];

  for (const articleId of articleIds) {
    const article = byId.get(articleId);
    if (!article) {
      results.push({
        articleId,
        title: "(not found)",
        ok: false,
        reason: "Article not found.",
      });
      continue;
    }

    const check = validateTransition({
      currentStatus: article.status,
      targetStatus,
      authorId: article.authorId,
      actor: user,
      publishAt: parsedPublishAt,
    });

    if (!check.ok) {
      results.push({
        articleId: article.id,
        title: article.title,
        ok: false,
        reason: check.error,
      });
      continue;
    }

    await db.$transaction(async (tx) => {
      await tx.article.update({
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
              ? `Bulk scheduled for ${check.nextPublishAt.toISOString()}`
              : "Bulk unpublished",
        },
      });
    });

    results.push({
      articleId: article.id,
      title: article.title,
      ok: true,
    });
  }

  const succeededCount = results.filter((r) => r.ok).length;
  const failedCount = results.length - succeededCount;

  return NextResponse.json({
    results,
    succeededCount,
    failedCount,
  });
}
