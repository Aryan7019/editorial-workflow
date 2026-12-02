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
  context: { params: Promise<{ id: string; revId: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;
  const { id, revId } = await context.params;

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
    return NextResponse.json({ error: "Invalid targetStatus." }, { status: 400 });
  }

  const revision = await db.articleRevision.findFirst({
    where: { id: revId, articleId: id },
    include: {
      article: {
        include: {
          section: { select: { id: true, isArchived: true } },
        },
      },
    },
  });

  if (!revision) {
    return NextResponse.json({ error: "Revision not found." }, { status: 404 });
  }

  const canView = await canViewArticle(user, revision.article);
  if (!canView) {
    return NextResponse.json(
      { error: "You do not have access to this article." },
      { status: 403 }
    );
  }

  if (user.role === "WRITER" && revision.article.section.isArchived) {
    return NextResponse.json(
      { error: "Cannot change revision status in an archived section." },
      { status: 403 }
    );
  }

  if (revision.status === "PUBLISHED") {
    return NextResponse.json(
      {
        error:
          "This revision is already published. Open a new revision for further changes.",
      },
      { status: 400 }
    );
  }

  let parsedPublishAt: Date | null = null;
  if (typeof body.publishAt === "string" && body.publishAt.trim()) {
    parsedPublishAt = new Date(body.publishAt);
  }

  const check = validateTransition({
    currentStatus: revision.status,
    targetStatus,
    authorId: revision.authorId,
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
    const nextRev = await tx.articleRevision.update({
      where: { id: revision.id },
      data: {
        status: targetStatus,
        publishAt: check.nextPublishAt,
        publishedAt: check.nextPublishedAt,
      },
    });

    if (targetStatus === "PUBLISHED") {
      // Live article content changes only once the revision itself reaches Published
      await tx.article.update({
        where: { id: revision.articleId },
        data: {
          title: revision.title,
          body: revision.body,
        },
      });

      await tx.articleTimelineEvent.create({
        data: {
          articleId: revision.articleId,
          actorId: user.id,
          eventType: "REVISION_PUBLISHED",
          oldStatus: revision.status,
          newStatus: "PUBLISHED",
          revisionId: revision.id,
          note: `Published revision #${revision.revisionNumber}`,
        },
      });
    } else {
      await tx.articleTimelineEvent.create({
        data: {
          articleId: revision.articleId,
          actorId: user.id,
          eventType: "REVISION_STATUS_CHANGED",
          oldStatus: revision.status,
          newStatus: targetStatus,
          revisionId: revision.id,
          note:
            targetStatus === "SCHEDULED" && check.nextPublishAt
              ? `Revision #${revision.revisionNumber} scheduled for ${check.nextPublishAt.toISOString()}`
              : `Revision #${revision.revisionNumber}`,
        },
      });
    }

    return nextRev;
  });

  return NextResponse.json({ revision: updated });
}
