import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ArticlesPage() {
  const user = await requirePageUser();

  const articles = await db.article.findMany({
    where:
      user.role === "EDITOR"
        ? { section: { isArchived: false } }
        : {
            section: {
              isArchived: false,
              writers: { some: { userId: user.id } },
            },
          },
    orderBy: { updatedAt: "desc" },
    include: {
      section: { select: { id: true, name: true } },
      author: { select: { id: true, name: true } },
    },
  });

  return (
    <div className="stack">
      <div className="space-between">
        <div>
          <h1 style={{ margin: 0 }}>Articles</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Articles across sections you can access ({articles.length}).
          </p>
        </div>
        <Link href="/articles/new" className="btn btn-primary">
          New article
        </Link>
      </div>

      <div className="card">
        {articles.length === 0 ? (
          <p className="muted">No articles found yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Section</th>
                <th>Author</th>
                <th>Status</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {articles.map((article) => (
                <tr key={article.id}>
                  <td>
                    <Link href={`/articles/${article.id}`}>
                      <strong>{article.title}</strong>
                    </Link>
                  </td>
                  <td>
                    <Link href={`/sections/${article.section.id}`}>
                      {article.section.name}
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
