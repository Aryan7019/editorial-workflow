import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { canViewArticle } from "@/lib/permissions";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  let body: { comment?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const comment = typeof body.comment === "string" ? body.comment.trim() : "";
  if (!comment) {
    return NextResponse.json(
      { error: "Comment cannot be empty." },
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
      { error: "You do not have access to comment on this article." },
      { status: 403 }
    );
  }

  const event = await db.articleTimelineEvent.create({
    data: {
      articleId: article.id,
      actorId: user.id,
      eventType: "COMMENT_ADDED",
      comment,
    },
  });

  return NextResponse.json({ event }, { status: 201 });
}
