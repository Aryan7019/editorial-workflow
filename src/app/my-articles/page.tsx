import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function MyArticlesPage() {
  const user = await requirePageUser();

  const articles = await db.article.findMany({
    where: { authorId: user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      section: { select: { id: true, name: true, isArchived: true } },
    },
  });

  return (
    <div className="stack">
      <div className="space-between">
        <div>
          <h1 style={{ margin: 0 }}>My Articles</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Every article you have written ({articles.length}).
          </p>
        </div>
        <Link href="/articles/new" className="btn btn-primary">
          New article
        </Link>
      </div>

      <div className="card">
        {articles.length === 0 ? (
          <p className="muted">You haven&apos;t written any articles yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Section</th>
                <th>Status</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {articles.map((article) => (
                <tr key={article.id}>
                  <td>
                    <Link href={`/articles/${article.id}`}>
                      {article.title}
                    </Link>
                  </td>
                  <td>
                    {article.section.name}{" "}
                    {article.section.isArchived && (
                      <span className="badge badge-archived">archived</span>
                    )}
                  </td>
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
