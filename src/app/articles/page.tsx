import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/auth";
import {
  findArticles,
  parseArticleSearchParams,
  type ArticleSearchParams,
} from "@/lib/articleQuery";

export const dynamic = "force-dynamic";

function buildPageUrl(params: ArticleSearchParams, targetPage: number): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.sectionId) sp.set("sectionId", params.sectionId);
  if (params.status) sp.set("status", params.status);
  if (params.authorId) sp.set("authorId", params.authorId);
  if (params.sortBy && params.sortBy !== "updatedAt") {
    sp.set("sortBy", params.sortBy);
  }
  if (params.sortDir && params.sortDir !== "desc") {
    sp.set("sortDir", params.sortDir);
  }
  if (targetPage > 1) {
    sp.set("page", String(targetPage));
  }
  const qs = sp.toString();
  return qs ? `/articles?${qs}` : "/articles";
}

export default async function ArticlesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePageUser();
  const rawParams = await searchParams;
  const parsed = parseArticleSearchParams(rawParams);

  const sectionWhere =
    user.role === "EDITOR"
      ? { isArchived: false }
      : {
          isArchived: false,
          writers: { some: { userId: user.id } },
        };

  const [result, sections, authors] = await Promise.all([
    findArticles(user, parsed),
    db.section.findMany({
      where: sectionWhere,
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.user.findMany({
      where: {
        authoredArticles: {
          some: { section: sectionWhere },
        },
      },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const startIndex =
    result.totalCount === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const endIndex = Math.min(
    result.page * result.pageSize,
    result.totalCount
  );

  return (
    <div className="stack">
      <div className="space-between">
        <div>
          <h1 style={{ margin: 0 }}>Articles</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Search and filter articles across sections you can access.
          </p>
        </div>
        <Link href="/articles/new" className="btn btn-primary">
          New article
        </Link>
      </div>

      <div className="card">
        <form method="GET" action="/articles" className="stack">
          <div className="row">
            <div className="field" style={{ flex: 2, minWidth: "200px" }}>
              <label htmlFor="filter-q">Search title or body</label>
              <input
                id="filter-q"
                name="q"
                className="input"
                defaultValue={parsed.q || ""}
                placeholder="Search keywords..."
              />
            </div>

            <div className="field" style={{ flex: 1, minWidth: "150px" }}>
              <label htmlFor="filter-section">Section</label>
              <select
                id="filter-section"
                name="sectionId"
                className="select"
                defaultValue={parsed.sectionId || ""}
              >
                <option value="">All sections</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field" style={{ flex: 1, minWidth: "150px" }}>
              <label htmlFor="filter-status">Status</label>
              <select
                id="filter-status"
                name="status"
                className="select"
                defaultValue={parsed.status || ""}
              >
                <option value="">All statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="IN_REVIEW">In Review</option>
                <option value="APPROVED">Approved</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="PUBLISHED">Published</option>
              </select>
            </div>

            <div className="field" style={{ flex: 1, minWidth: "150px" }}>
              <label htmlFor="filter-author">Author</label>
              <select
                id="filter-author"
                name="authorId"
                className="select"
                defaultValue={parsed.authorId || ""}
              >
                <option value="">All authors</option>
                {authors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="row" style={{ alignItems: "flex-end" }}>
            <div className="field" style={{ width: "180px" }}>
              <label htmlFor="filter-sort">Sort by</label>
              <select
                id="filter-sort"
                name="sortBy"
                className="select"
                defaultValue={parsed.sortBy || "updatedAt"}
              >
                <option value="updatedAt">Last updated</option>
                <option value="status">Status</option>
                <option value="publishAt">Publish time</option>
              </select>
            </div>

            <div className="field" style={{ width: "140px" }}>
              <label htmlFor="filter-dir">Order</label>
              <select
                id="filter-dir"
                name="sortDir"
                className="select"
                defaultValue={parsed.sortDir || "desc"}
              >
                <option value="desc">Newest / Desc</option>
                <option value="asc">Oldest / Asc</option>
              </select>
            </div>

            <button type="submit" className="btn btn-primary">
              Apply
            </button>
            <Link href="/articles" className="btn">
              Reset
            </Link>
          </div>
        </form>
      </div>

      <div className="card stack">
        <div className="space-between">
          <span className="muted">
            Showing {startIndex}–{endIndex} of{" "}
            <strong>{result.totalCount}</strong> matching articles
          </span>
          <span className="muted">
            Page {result.page} of {result.totalPages}
          </span>
        </div>

        {result.items.length === 0 ? (
          <p className="muted">No articles match your filters.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Section</th>
                <th>Author</th>
                <th>Status</th>
                <th>Publish time</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((article) => {
                const pubDate = article.publishedAt ?? article.publishAt;
                return (
                  <tr key={article.id}>
                    <td>
                      <Link href={`/articles/${article.id}`}>
                        <strong>{article.title}</strong>
                      </Link>
                    </td>
                    <td>
                      <Link href={`/sections/${article.sectionId}`}>
                        {article.sectionName}
                      </Link>
                    </td>
                    <td>{article.authorName}</td>
                    <td>
                      <span className="badge">
                        {article.status.toLowerCase().replace("_", " ")}
                      </span>
                    </td>
                    <td className="muted">
                      {pubDate ? new Date(pubDate).toLocaleString() : "—"}
                    </td>
                    <td className="muted">
                      {new Date(article.updatedAt).toISOString().slice(0, 10)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {result.totalPages > 1 && (
          <div className="space-between">
            <div>
              {result.page > 1 ? (
                <Link
                  href={buildPageUrl(parsed, result.page - 1)}
                  className="btn"
                >
                  Previous
                </Link>
              ) : (
                <span className="muted">Previous</span>
              )}
            </div>
            <div>
              {result.page < result.totalPages ? (
                <Link
                  href={buildPageUrl(parsed, result.page + 1)}
                  className="btn"
                >
                  Next
                </Link>
              ) : (
                <span className="muted">Next</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
