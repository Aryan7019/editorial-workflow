import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { canEditArticle } from "@/lib/permissions";
import { evaluateContentEdit } from "@/lib/workflow";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; revId: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;
  const { id, revId } = await context.params;

  let body: { title?: unknown; body?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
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

  // Writers can edit revisions on their own article (or revisions they authored)
  const perm = canEditArticle(user, {
    authorId: revision.article.authorId,
    section: revision.article.section,
  });
  if (!perm.allowed && revision.authorId !== user.id) {
    return NextResponse.json({ error: perm.reason }, { status: 403 });
  }

  const editResult = evaluateContentEdit({
    currentStatus: revision.status,
    currentTitle: revision.title,
    currentBody: revision.body,
    nextTitle: typeof body.title === "string" ? body.title : undefined,
    nextBody: typeof body.body === "string" ? body.body : undefined,
    publishedErrorMessage: "Published revisions cannot be edited.",
  });

  if (!editResult.ok) {
    return NextResponse.json(
      { error: editResult.error },
      { status: editResult.statusCode }
    );
  }

  const { title, body: content, needsDemotion } = editResult;

  const updated = await db.$transaction(async (tx) => {
    const nextRev = await tx.articleRevision.update({
      where: { id: revision.id },
      data: {
        title,
        body: content,
        ...(needsDemotion
          ? {
              status: "IN_REVIEW",
              publishAt: null,
            }
          : {}),
      },
    });

    if (needsDemotion) {
      await tx.articleTimelineEvent.create({
        data: {
          articleId: revision.articleId,
          actorId: user.id,
          eventType: "REVISION_STATUS_CHANGED",
          oldStatus: revision.status,
          newStatus: "IN_REVIEW",
          revisionId: revision.id,
          note: `Revision #${revision.revisionNumber} content edited; returned to In Review`,
        },
      });
    }

    return nextRev;
  });

  return NextResponse.json({
    revision: updated,
    returnedToReview: needsDemotion,
  });
}
