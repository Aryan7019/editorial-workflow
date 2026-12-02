import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireApiEditor, requireApiUser } from "@/lib/auth";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const includeArchived =
    user.role === "EDITOR" && searchParams.get("includeArchived") === "true";

  const where: Prisma.SectionWhereInput =
    user.role === "EDITOR"
      ? includeArchived
        ? {}
        : { isArchived: false }
      : {
          isArchived: false,
          writers: { some: { userId: user.id } },
        };

  const sections = await db.section.findMany({
    where,
    orderBy: [{ isArchived: "asc" }, { name: "asc" }],
    include: {
      owningEditor: { select: { id: true, name: true, email: true } },
      writers: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
      _count: { select: { articles: true } },
    },
  });

  return NextResponse.json({ sections });
}

export async function POST(request: Request) {
  const auth = await requireApiEditor();
  if (auth.error) return auth.error;

  let body: { name?: unknown; description?: unknown; owningEditorId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const owningEditorId =
    typeof body.owningEditorId === "string" && body.owningEditorId.trim()
      ? body.owningEditorId.trim()
      : auth.user.id;

  if (!name) {
    return NextResponse.json({ error: "Section name is required." }, { status: 400 });
  }
  if (!description) {
    return NextResponse.json(
      { error: "Section description is required." },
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
    const section = await db.section.create({
      data: {
        name,
        description,
        owningEditorId,
      },
      include: {
        owningEditor: { select: { id: true, name: true, email: true } },
      },
    });
    return NextResponse.json({ section }, { status: 201 });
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
