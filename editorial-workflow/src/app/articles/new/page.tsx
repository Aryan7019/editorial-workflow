import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/auth";
import ArticleForm from "@/components/ArticleForm";

export const dynamic = "force-dynamic";

export default async function NewArticlePage({
  searchParams,
}: {
  searchParams: Promise<{ sectionId?: string }>;
}) {
  const user = await requirePageUser();
  const params = await searchParams;

  const sections = await db.section.findMany({
    where:
      user.role === "EDITOR"
        ? { isArchived: false }
        : {
            isArchived: false,
            writers: { some: { userId: user.id } },
          },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  const validDefault =
    params.sectionId && sections.some((s) => s.id === params.sectionId)
      ? params.sectionId
      : undefined;

  return (
    <div className="stack">
      <div className="space-between">
        <h1 style={{ margin: 0 }}>New article</h1>
        <Link href="/articles" className="btn">
          Back to articles
        </Link>
      </div>

      <div className="card">
        {sections.length === 0 ? (
          <p className="muted">
            {user.role === "EDITOR"
              ? "Create an active section first before adding an article."
              : "You are not assigned to any active sections yet, so you cannot create an article."}
          </p>
        ) : (
          <ArticleForm
            mode="create"
            sections={sections}
            defaultSectionId={validDefault}
          />
        )}
      </div>
    </div>
  );
}
