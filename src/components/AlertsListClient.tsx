"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

export type AlertItemView = {
  id: string;
  title: string;
  publishAt: string;
  sectionId: string;
  sectionName: string;
  authorName: string;
};

export default function AlertsListClient({
  alerts,
  isEditor,
}: {
  alerts: AlertItemView[];
  isEditor: boolean;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function handleDismiss(articleId: string) {
    setError("");
    setBusyId(articleId);
    try {
      const res = await fetch(`/api/alerts/${articleId}/dismiss`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not dismiss alert.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while dismissing alert.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleTransition(
    articleId: string,
    targetStatus: "PUBLISHED" | "APPROVED"
  ) {
    setError("");
    setBusyId(articleId);
    try {
      const res = await fetch(`/api/articles/${articleId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update article.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while updating article.");
    } finally {
      setBusyId(null);
    }
  }

  if (alerts.length === 0) {
    return <p className="muted">No overdue scheduled articles.</p>;
  }

  return (
    <div className="stack">
      {error && <div className="alert-error">{error}</div>}

      <table className="table">
        <thead>
          <tr>
            <th>Article</th>
            <th>Section</th>
            <th>Author</th>
            <th>Scheduled publish time</th>
            {isEditor && <th>Actions</th>}
          </tr>
        </thead>
        <tbody>
          {alerts.map((alert) => (
            <tr key={alert.id}>
              <td>
                <Link href={`/articles/${alert.id}`}>
                  <strong>{alert.title}</strong>
                </Link>
              </td>
              <td>
                <Link href={`/sections/${alert.sectionId}`}>
                  {alert.sectionName}
                </Link>
              </td>
              <td>{alert.authorName}</td>
              <td>{new Date(alert.publishAt).toLocaleString()}</td>
              {isEditor && (
                <td>
                  <div className="row" style={{ gap: "6px" }}>
                    <button
                      type="button"
                      disabled={busyId === alert.id}
                      onClick={() => handleTransition(alert.id, "PUBLISHED")}
                      className="btn btn-primary"
                    >
                      Publish now
                    </button>
                    <button
                      type="button"
                      disabled={busyId === alert.id}
                      onClick={() => handleTransition(alert.id, "APPROVED")}
                      className="btn"
                    >
                      Unpublish
                    </button>
                    <button
                      type="button"
                      disabled={busyId === alert.id}
                      onClick={() => handleDismiss(alert.id)}
                      className="btn"
                    >
                      Dismiss
                    </button>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
