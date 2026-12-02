import { db } from "./db";
import type { SessionUser } from "./auth";

export async function canCreateInSection(
  user: SessionUser,
  sectionId: string
): Promise<{ allowed: boolean; reason?: string }> {
  const section = await db.section.findUnique({
    where: { id: sectionId },
    select: { id: true, isArchived: true },
  });

  if (!section) {
    return { allowed: false, reason: "Section not found." };
  }
  if (section.isArchived) {
    return {
      allowed: false,
      reason: "Cannot create articles in an archived section.",
    };
  }
  if (user.role === "EDITOR") {
    return { allowed: true };
  }

  const assignment = await db.sectionWriter.findUnique({
    where: {
      sectionId_userId: { sectionId, userId: user.id },
    },
  });

  if (!assignment) {
    return {
      allowed: false,
      reason: "Writers can only create articles in sections they are assigned to.",
    };
  }

  return { allowed: true };
}

export async function canViewArticle(
  user: SessionUser,
  article: {
    authorId: string;
    sectionId: string;
    section: { isArchived: boolean };
  }
): Promise<boolean> {
  if (user.role === "EDITOR") {
    return true;
  }
  if (article.section.isArchived) {
    return false;
  }
  if (article.authorId === user.id) {
    return true;
  }
  const assignment = await db.sectionWriter.findUnique({
    where: {
      sectionId_userId: {
        sectionId: article.sectionId,
        userId: user.id,
      },
    },
  });
  return Boolean(assignment);
}

export function canEditArticle(
  user: SessionUser,
  article: { authorId: string; section: { isArchived: boolean } }
): { allowed: boolean; reason?: string } {
  if (user.role === "EDITOR") {
    return { allowed: true };
  }
  if (article.section.isArchived) {
    return {
      allowed: false,
      reason: "Articles in archived sections cannot be edited.",
    };
  }
  if (article.authorId !== user.id) {
    return {
      allowed: false,
      reason: "Writers can only edit their own articles.",
    };
  }
  return { allowed: true };
}
