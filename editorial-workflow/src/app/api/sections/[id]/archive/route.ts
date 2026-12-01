import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireApiEditor } from "@/lib/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiEditor();
  if (auth.error) return auth.error;
  const { id } = await context.params;

  let body: { archived?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    // Allow empty body to default to archiving
  }

  const existing = await db.section.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Section not found." }, { status: 404 });
  }

  const isArchived =
    typeof body.archived === "boolean" ? body.archived : !existing.isArchived;

  const section = await db.section.update({
    where: { id },
    data: { isArchived },
  });

  return NextResponse.json({ section });
}
