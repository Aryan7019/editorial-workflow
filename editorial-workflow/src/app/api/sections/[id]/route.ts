import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireApiEditor, requireApiUser } from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  const section = await db.section.findUnique({
    where: { id },
    include: {
      owningEditor: { select: { id: true, name: true, email: true } },
      writers: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
      articles: {
        orderBy: { updatedAt: "desc" },
        include: {
          author: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });

  if (!section) {
    return NextResponse.json({ error: "Section not found." }, { status: 404 });
  }

  if (user.role === "WRITER") {
    const isAssigned = section.writers.some((w) => w.userId === user.id);
    if (section.isArchived || !isAssigned) {
      return NextResponse.json(
        { error: "You do not have access to this section." },
        { status: 403 }
      );
    }
  }

  return NextResponse.json({ section });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiEditor();
  if (auth.error) return auth.error;
  const { id } = await context.params;

  let body: { name?: unknown; description?: unknown; owningEditorId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const existing = await db.section.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Section not found." }, { status: 404 });
  }

  const name =
    typeof body.name === "string" ? body.name.trim() : existing.name;
  const description =
    typeof body.description === "string"
      ? body.description.trim()
      : existing.description;
  const owningEditorId =
    typeof body.owningEditorId === "string" && body.owningEditorId.trim()
      ? body.owningEditorId.trim()
      : existing.owningEditorId;

  if (!name || !description) {
    return NextResponse.json(
      { error: "Name and description cannot be empty." },
      { status: 400 }
    );
  }

  const owner = await db.user.findUnique({ where: { id: owningEditorId } });
  if (!owner || owner.role !== "EDITOR") {
    return NextResponse.json(
      { error: "Owning editor must be a valid editor account." },
      { status: 400 }
    );
  }

  try {
    const section = await db.section.update({
      where: { id },
      data: { name, description, owningEditorId },
      include: {
        owningEditor: { select: { id: true, name: true, email: true } },
      },
    });
    return NextResponse.json({ section });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "A section with that name already exists." },
        { status: 409 }
      );
    }
    throw err;
  }
}
