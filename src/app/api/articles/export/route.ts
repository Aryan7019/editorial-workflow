import { db } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { buildCsv } from "@/lib/csv";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;

  const articles = await db.article.findMany({
    where: {
      status: { in: ["SCHEDULED", "PUBLISHED"] },
      section:
        user.role === "EDITOR"
          ? { isArchived: false }
          : {
              isArchived: false,
              writers: { some: { userId: user.id } },
            },
    },
    include: {
      section: { select: { name: true } },
      author: { select: { name: true } },
    },
    orderBy: [{ updatedAt: "desc" }],
  });

  const sorted = [...articles].sort((a, b) => {
    const aTime = (a.publishedAt ?? a.publishAt)?.getTime() ?? 0;
    const bTime = (b.publishedAt ?? b.publishAt)?.getTime() ?? 0;
    return aTime - bTime;
  });

  const csv = buildCsv(
    ["Title", "Status", "Section", "Author", "Publish Time"],
    sorted.map((a) => {
      const pubTime = a.publishedAt ?? a.publishAt;
      return [
        a.title,
        a.status,
        a.section.name,
        a.author.name,
        pubTime ? pubTime.toISOString() : "",
      ];
    })
  );

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="editorial-calendar.csv"',
    },
  });
}
