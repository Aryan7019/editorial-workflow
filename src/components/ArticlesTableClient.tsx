"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ArticleStatus } from "@prisma/client";

export type TableArticleItem = {
  id: string;
  title: string;
  status: ArticleStatus;
  publishAt: string | null;
  publishedAt: string | null;
  updatedAt: string;
  sectionId: string;
  sectionName: string;
  authorName: string;
};

type BulkResultItem = {
  articleId: string;
  title: string;
  ok: boolean;
  reason?: string;
};

export default function ArticlesTableClient({
  items,
  isEditor,
}: {
  items: TableArticleItem[];
  isEditor: boolean;
}) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [scheduleInput, setScheduleInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<{
    actionLabel: string;
    succeededCount: number;
    failedCount: number;
    results: BulkResultItem[];
  } | null>(null);

  const allOnPageSelected =
    items.length > 0 && items.every((item) => selectedIds.includes(item.id));

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleAllOnPage() {
    if (allOnPageSelected) {
      const pageSet = new Set(items.map((i) => i.id));
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...items.map((i) => i.id)]);
      setSelectedIds(Array.from(merged));
    }
  }

  async function runBulk(action: "schedule" | "unpublish") {
    if (selectedIds.length === 0) {
      setError("Select at least one article first.");
      return;
    }

    let publishAtIso: string | undefined;
    if (action === "schedule") {
      if (!scheduleInput) {
        setError("Pick a future publish date and time for bulk scheduling.");
        return;
      }
      publishAtIso = new Date(scheduleInput).toISOString();
    }

    setError("");
    setBusy(true);

    try {
      const res = await fetch("/api/articles/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          articleIds: selectedIds,
          action,
          publishAt: publishAtIso,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Bulk action failed.");
        return;
      }

      setReport({
        actionLabel: action === "schedule" ? "Bulk schedule" : "Bulk unpublish",
        succeededCount: data.succeededCount,
        failedCount: data.failedCount,
        results: data.results,
      });
      setSelectedIds([]);
      router.refresh();
    } catch {
      setError("Network error while running bulk action.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      {isEditor && (
        <div
          className="row"
          style={{
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 12px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "4px",
          }}
        >
          <span className="muted">
            <strong>{selectedIds.length}</strong> selected
          </span>

          <div className="row" style={{ alignItems: "center", gap: "8px" }}>
            <input
              type="datetime-local"
              className="input"
              style={{ width: "auto" }}
              value={scheduleInput}
              onChange={(e) => setScheduleInput(e.target.value)}
            />
            <button
              type="button"
              disabled={busy || selectedIds.length === 0}
              onClick={() => runBulk("schedule")}
              className="btn btn-primary"
            >
              Bulk schedule
            </button>
            <button
              type="button"
              disabled={busy || selectedIds.length === 0}
              onClick={() => runBulk("unpublish")}
              className="btn"
            >
              Bulk unpublish
            </button>
          </div>
        </div>
      )}

      {error && <div className="alert-error">{error}</div>}

      {report && (
        <div
          className="stack"
          style={{
            padding: "12px",
            border: "1px solid #cbd5e1",
            borderRadius: "4px",
            background: "#f8fafc",
          }}
        >
          <div className="space-between">
            <strong>
              {report.actionLabel} result: {report.succeededCount} succeeded,{" "}
              {report.failedCount} rejected
            </strong>
            <button
              type="button"
              className="btn"
              onClick={() => setReport(null)}
            >
              Dismiss
            </button>
          </div>
          <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "14px" }}>
            {report.results.map((r) => (
              <li key={r.articleId} style={{ marginBottom: "4px" }}>
                <strong>{r.title}</strong>:{" "}
                {r.ok ? (
                  <span style={{ color: "#166534" }}>Succeeded</span>
                ) : (
                  <span style={{ color: "#991b1b" }}>
                    Rejected — {r.reason}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <table className="table">
        <thead>
          <tr>
            {isEditor && (
              <th style={{ width: "36px" }}>
                <input
                  type="checkbox"
                  checked={allOnPageSelected}
                  onChange={toggleAllOnPage}
                  aria-label="Select all articles on page"
                />
              </th>
            )}
            <th>Title</th>
            <th>Section</th>
            <th>Author</th>
            <th>Status</th>
            <th>Publish time</th>
            <th>Updated</th>
          </tr>
        </thead>
        <tbody>
          {items.map((article) => {
            const pubDate = article.publishedAt ?? article.publishAt;
            return (
              <tr key={article.id}>
                {isEditor && (
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(article.id)}
                      onChange={() => toggleOne(article.id)}
                      aria-label={`Select ${article.title}`}
                    />
                  </td>
                )}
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
                  {article.updatedAt.slice(0, 10)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
