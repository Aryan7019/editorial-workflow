import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { canCreateInSection } from "@/lib/permissions";
import { findArticles, parseArticleSearchParams } from "@/lib/articleQuery";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const raw: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    raw[key] = value;
  });

  const parsed = parseArticleSearchParams(raw);
  const result = await findArticles(auth.user, parsed);

  return NextResponse.json(result);
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;

  let body: { title?: unknown; body?: unknown; sectionId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const content = typeof body.body === "string" ? body.body.trim() : "";
  const sectionId =
    typeof body.sectionId === "string" ? body.sectionId.trim() : "";

  if (!sectionId) {
    return NextResponse.json({ error: "Section is required." }, { status: 400 });
  }
  if (!title) {
    return NextResponse.json({ error: "Title is required." }, { status: 400 });
  }
  if (!content) {
    return NextResponse.json({ error: "Body is required." }, { status: 400 });
  }

  const perm = await canCreateInSection(user, sectionId);
  if (!perm.allowed) {
    const status = perm.reason === "Section not found." ? 404 : 403;
    return NextResponse.json({ error: perm.reason }, { status });
  }

  const article = await db.$transaction(async (tx) => {
    const created = await tx.article.create({
      data: {
        sectionId,
        authorId: user.id,
        title,
        body: content,
        status: "DRAFT",
      },
    });

    await tx.articleTimelineEvent.create({
      data: {
        articleId: created.id,
        actorId: user.id,
        eventType: "ARTICLE_CREATED",
        newStatus: "DRAFT",
      },
    });

    return created;
  });

  return NextResponse.json({ article }, { status: 201 });
}
