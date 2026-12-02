import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { canEditArticle } from "@/lib/permissions";

export async function POST(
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
      section: { select: { id: true, isArchived: true } },
      revisions: {
        orderBy: { revisionNumber: "desc" },
      },
    },
  });

  if (!article) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  const perm = canEditArticle(user, article);
  if (!perm.allowed) {
    return NextResponse.json({ error: perm.reason }, { status: 403 });
  }

  if (article.status !== "PUBLISHED") {
    return NextResponse.json(
      {
        error:
          "Revisions can only be opened once an article is Published. Edit the article directly instead.",
      },
      { status: 400 }
    );
  }

  const activeRevision = article.revisions.find((r) => r.status !== "PUBLISHED");
  if (activeRevision) {
    return NextResponse.json(
      {
        error: `Revision #${activeRevision.revisionNumber} is already open (${activeRevision.status
          .toLowerCase()
          .replace("_", " ")}). Finish or publish it before opening another.`,
      },
      { status: 409 }
    );
  }

  const nextNumber = (article.revisions[0]?.revisionNumber ?? 0) + 1;

  const revision = await db.$transaction(async (tx) => {
    const created = await tx.articleRevision.create({
      data: {
        articleId: article.id,
        revisionNumber: nextNumber,
        authorId: user.id,
        title: article.title,
        body: article.body,
        status: "DRAFT",
      },
    });

    await tx.articleTimelineEvent.create({
      data: {
        articleId: article.id,
        actorId: user.id,
        eventType: "REVISION_OPENED",
        newStatus: "DRAFT",
        revisionId: created.id,
        note: `Opened revision #${nextNumber}`,
      },
    });

    return created;
  });

  return NextResponse.json({ revision }, { status: 201 });
}
