import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/auth";
import SectionManagePanel from "@/components/SectionManagePanel";

export const dynamic = "force-dynamic";

export default async function SectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;

  const section = await db.section.findUnique({
    where: { id },
    include: {
      owningEditor: { select: { id: true, name: true, email: true } },
      writers: {
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { user: { name: "asc" } },
      },
      articles: {
        orderBy: { updatedAt: "desc" },
        include: {
          author: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!section) {
    notFound();
  }

  const assignedWriters = section.writers.map((w) => w.user);

  if (user.role === "WRITER") {
    const isAssigned = assignedWriters.some((w) => w.id === user.id);
    if (section.isArchived || !isAssigned) {
      return (
        <div className="card">
          <h1 style={{ marginTop: 0 }}>Access denied</h1>
          <p className="muted">
            You can only view active sections you are assigned to.
          </p>
          <Link href="/sections" className="btn">
            Back to my sections
          </Link>
        </div>
      );
    }
  }

  const [editors, allWriters] =
    user.role === "EDITOR"
      ? await Promise.all([
          db.user.findMany({
            where: { role: "EDITOR" },
            select: { id: true, name: true, email: true },
            orderBy: { name: "asc" },
          }),
          db.user.findMany({
            where: { role: "WRITER" },
            select: { id: true, name: true, email: true },
            orderBy: { name: "asc" },
          }),
        ])
      : [[], []];

  return (
    <div className="stack">
      <div className="space-between">
        <div>
          <div className="row" style={{ alignItems: "center", gap: "10px" }}>
            <h1 style={{ margin: 0 }}>{section.name}</h1>
            {section.isArchived && (
              <span className="badge badge-archived">archived</span>
            )}
          </div>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {section.description} — Owning editor:{" "}
            <strong>{section.owningEditor.name}</strong>
          </p>
        </div>

        <Link href="/sections" className="btn">
          All sections
        </Link>
      </div>

      {user.role === "EDITOR" && (
        <SectionManagePanel
          section={{
            id: section.id,
            name: section.name,
            description: section.description,
            owningEditorId: section.owningEditorId,
            isArchived: section.isArchived,
          }}
          editors={editors}
          assignedWriters={assignedWriters}
          allWriters={allWriters}
        />
      )}

      <div className="card">
        <div className="space-between" style={{ marginBottom: "12px" }}>
          <h2 style={{ margin: 0, fontSize: "17px" }}>
            Articles in {section.name} ({section.articles.length})
          </h2>
          {!section.isArchived && (
            <Link
              href={`/articles/new?sectionId=${section.id}`}
              className="btn btn-primary"
            >
              New article
            </Link>
          )}
        </div>

        {section.articles.length === 0 ? (
          <p className="muted">No articles in this section yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Author</th>
                <th>Status</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {section.articles.map((article) => (
                <tr key={article.id}>
                  <td>
                    <Link href={`/articles/${article.id}`}>
                      {article.title}
                    </Link>
                  </td>
                  <td>{article.author.name}</td>
                  <td>
                    <span className="badge">
                      {article.status.toLowerCase().replace("_", " ")}
                    </span>
                  </td>
                  <td className="muted">
                    {article.updatedAt.toISOString().slice(0, 10)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
