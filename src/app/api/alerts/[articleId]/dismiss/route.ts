import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireApiEditor } from "@/lib/auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ articleId: string }> }
) {
  const auth = await requireApiEditor();
  if (auth.error) return auth.error;
  const { articleId } = await context.params;

  const article = await db.article.findUnique({
    where: { id: articleId },
    select: {
      id: true,
      status: true,
      publishAt: true,
      scheduleVersion: true,
    },
  });

  if (!article) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  if (
    article.status !== "SCHEDULED" ||
    !article.publishAt ||
    article.publishAt.getTime() > Date.now()
  ) {
    return NextResponse.json(
      { error: "This article does not currently have an overdue alert." },
      { status: 400 }
    );
  }

  await db.article.update({
    where: { id: article.id },
    data: { alertDismissedVersion: article.scheduleVersion },
  });

  return NextResponse.json({ ok: true });
}
