import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { canEditArticle, canViewArticle } from "@/lib/permissions";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  const article = await db.article.findUnique({
    where: { id },
    include: {
      section: { select: { id: true, name: true, isArchived: true } },
      author: { select: { id: true, name: true, email: true } },
    },
  });

  if (!article) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  const allowed = await canViewArticle(user, article);
  if (!allowed) {
    return NextResponse.json(
      { error: "You do not have access to this article." },
      { status: 403 }
    );
  }

  return NextResponse.json({ article });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  let body: { title?: unknown; body?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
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

  const perm = canEditArticle(user, article);
  if (!perm.allowed) {
    return NextResponse.json({ error: perm.reason }, { status: 403 });
  }

  if (article.status === "PUBLISHED") {
    return NextResponse.json(
      {
        error:
          "Published articles cannot be edited directly. Open a new revision instead.",
      },
      { status: 409 }
    );
  }

  const title =
    typeof body.title === "string" ? body.title.trim() : article.title;
  const content =
    typeof body.body === "string" ? body.body.trim() : article.body;

  if (!title || !content) {
    return NextResponse.json(
      { error: "Title and body cannot be empty." },
      { status: 400 }
    );
  }

  const contentChanged = title !== article.title || content !== article.body;
  const needsDemotion =
    contentChanged &&
    (article.status === "APPROVED" || article.status === "SCHEDULED");

  const updated = await db.$transaction(async (tx) => {
    const nextArticle = await tx.article.update({
      where: { id },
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
          articleId: article.id,
          actorId: user.id,
          eventType: "STATUS_CHANGED",
          oldStatus: article.status,
          newStatus: "IN_REVIEW",
          note: "Content edited; returned to In Review",
        },
      });
    }

    return nextArticle;
  });

  return NextResponse.json({
    article: updated,
    returnedToReview: needsDemotion,
  });
}
