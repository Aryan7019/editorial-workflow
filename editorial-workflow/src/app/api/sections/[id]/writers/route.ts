import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireApiEditor } from "@/lib/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiEditor();
  if (auth.error) return auth.error;
  const { id: sectionId } = await context.params;

  let body: { userId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  if (!userId) {
    return NextResponse.json({ error: "userId is required." }, { status: 400 });
  }

  const [section, targetUser] = await Promise.all([
    db.section.findUnique({ where: { id: sectionId } }),
    db.user.findUnique({ where: { id: userId } }),
  ]);

  if (!section) {
    return NextResponse.json({ error: "Section not found." }, { status: 404 });
  }
  if (!targetUser || targetUser.role !== "WRITER") {
    return NextResponse.json(
      { error: "Assigned user must be a writer." },
      { status: 400 }
    );
  }

  await db.sectionWriter.upsert({
    where: {
      sectionId_userId: { sectionId, userId },
    },
    update: {},
    create: { sectionId, userId },
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiEditor();
  if (auth.error) return auth.error;
  const { id: sectionId } = await context.params;

  const { searchParams } = new URL(request.url);
  let userId = searchParams.get("userId") || "";

  if (!userId) {
    try {
      const body = (await request.json()) as { userId?: unknown };
      if (typeof body.userId === "string") {
        userId = body.userId.trim();
      }
    } catch {
      // ignore missing JSON body if query param wasn't set
    }
  }

  if (!userId) {
    return NextResponse.json({ error: "userId is required." }, { status: 400 });
  }

  await db.sectionWriter.deleteMany({
    where: { sectionId, userId },
  });

  return NextResponse.json({ ok: true });
}
