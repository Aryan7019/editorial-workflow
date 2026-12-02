"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ArticleStatus, UserRole } from "@prisma/client";

export type RevisionView = {
  id: string;
  revisionNumber: number;
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  status: ArticleStatus;
  publishAt: string | null;
  publishedAt: string | null;
  createdAt: string;
};

type Props = {
  articleId: string;
  articleStatus: ArticleStatus;
  canOpenOrEdit: boolean;
  currentUserId: string;
  currentUserRole: UserRole;
  revisions: RevisionView[];
};

export default function ArticleRevisionPanel({
  articleId,
  articleStatus,
  canOpenOrEdit,
  currentUserId,
  currentUserRole,
  revisions,
}: Props) {
  const router = useRouter();
  const activeRevision = revisions.find((r) => r.status !== "PUBLISHED") || null;

  const [title, setTitle] = useState(activeRevision?.title || "");
  const [body, setBody] = useState(activeRevision?.body || "");
  const [scheduleInput, setScheduleInput] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const isEditor = currentUserRole === "EDITOR";

  async function openRevision() {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const res = await fetch(`/api/articles/${articleId}/revisions`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not open revision.");
        return;
      }
      setTitle(data.revision.title);
      setBody(data.revision.body);
      setMessage(`Opened revision #${data.revision.revisionNumber}.`);
      router.refresh();
    } catch {
      setError("Network error while opening revision.");
    } finally {
      setBusy(false);
    }
  }

  async function saveRevision(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRevision) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const res = await fetch(
        `/api/articles/${articleId}/revisions/${activeRevision.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, body }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save revision.");
        return;
      }
      setMessage(
        data.returnedToReview
          ? "Revision saved. Because content changed, it returned to In Review."
          : "Revision saved."
      );
      router.refresh();
    } catch {
      setError("Network error while saving revision.");
    } finally {
      setBusy(false);
    }
  }

  async function transitionRevision(
    targetStatus: ArticleStatus,
    scheduleAt?: string
  ) {
    if (!activeRevision) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const res = await fetch(
        `/api/articles/${articleId}/revisions/${activeRevision.id}/transition`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetStatus,
            publishAt: scheduleAt || undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update revision status.");
        return;
      }
      setMessage(
        targetStatus === "PUBLISHED"
          ? "Revision published. Live article content has been updated."
          : `Revision moved to ${targetStatus.toLowerCase().replace("_", " ")}.`
      );
      router.refresh();
    } catch {
      setError("Network error while updating revision.");
    } finally {
      setBusy(false);
    }
  }

  function handleSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!scheduleInput) {
      setError("Pick a future date and time first.");
      return;
    }
    transitionRevision("SCHEDULED", new Date(scheduleInput).toISOString());
  }

  const isRevAuthor = activeRevision
    ? currentUserId === activeRevision.authorId
    : false;

  return (
    <div className="card stack">
      <div className="space-between">
        <h2 style={{ margin: 0, fontSize: "17px" }}>Revisions</h2>
        {articleStatus === "PUBLISHED" && !activeRevision && canOpenOrEdit && (
          <button
            type="button"
            disabled={busy}
            onClick={openRevision}
            className="btn btn-primary"
          >
            Open new revision
          </button>
        )}
      </div>

      {articleStatus === "PUBLISHED" && !activeRevision && (
        <p className="muted" style={{ margin: 0 }}>
          Published articles cannot be edited directly. Open a revision to propose
          changes — the live article updates only when that revision is published.
        </p>
      )}

      {error && <div className="alert-error">{error}</div>}
      {message && <div className="alert-success">{message}</div>}

      {activeRevision && (
        <div
          className="stack"
          style={{
            border: "1px solid #cbd5e1",
            borderRadius: "6px",
            padding: "14px",
            background: "#f8fafc",
          }}
        >
          <div className="space-between">
            <strong>
              Open Revision #{activeRevision.revisionNumber} (by{" "}
              {activeRevision.authorName})
            </strong>
            <span className="badge">
              {activeRevision.status.toLowerCase().replace("_", " ")}
            </span>
          </div>

          {activeRevision.publishAt && activeRevision.status === "SCHEDULED" && (
            <p className="muted" style={{ margin: 0 }}>
              Scheduled for:{" "}
              <strong>
                {new Date(activeRevision.publishAt).toLocaleString()}
              </strong>
            </p>
          )}

          <div className="row" style={{ alignItems: "center" }}>
            {activeRevision.status === "DRAFT" && (isRevAuthor || isEditor) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => transitionRevision("IN_REVIEW")}
                className="btn btn-primary"
              >
                Submit revision for review
              </button>
            )}

            {activeRevision.status === "IN_REVIEW" && isEditor && !isRevAuthor && (
              <button
                type="button"
                disabled={busy}
                onClick={() => transitionRevision("APPROVED")}
                className="btn btn-primary"
              >
                Approve revision
              </button>
            )}

            {activeRevision.status === "IN_REVIEW" && isRevAuthor && (
              <span className="muted">
                Waiting for another editor to approve this revision.
              </span>
            )}

            {activeRevision.status === "APPROVED" && isEditor && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => transitionRevision("PUBLISHED")}
                  className="btn btn-primary"
                >
                  Publish revision now
                </button>
                <form
                  onSubmit={handleSchedule}
                  className="row"
                  style={{ alignItems: "center", gap: "8px" }}
                >
                  <input
                    type="datetime-local"
                    className="input"
                    style={{ width: "auto" }}
                    value={scheduleInput}
                    onChange={(e) => setScheduleInput(e.target.value)}
                    required
                  />
                  <button type="submit" disabled={busy} className="btn">
                    Schedule revision
                  </button>
                </form>
              </>
            )}

            {activeRevision.status === "SCHEDULED" && isEditor && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => transitionRevision("PUBLISHED")}
                  className="btn btn-primary"
                >
                  Publish revision now
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => transitionRevision("APPROVED")}
                  className="btn"
                >
                  Unpublish revision
                </button>
              </>
            )}
          </div>

          {canOpenOrEdit ? (
            <form onSubmit={saveRevision} className="stack">
              <div className="field">
                <label htmlFor="rev-title">Revision title</label>
                <input
                  id="rev-title"
                  className="input"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="rev-body">Revision body</label>
                <textarea
                  id="rev-body"
                  className="textarea"
                  rows={6}
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
              </div>
              <div>
                <button
                  type="submit"
                  disabled={busy}
                  className="btn btn-primary"
                >
                  Save revision draft
                </button>
              </div>
            </form>
          ) : (
            <div className="stack">
              <div>
                <strong>{activeRevision.title}</strong>
              </div>
              <div style={{ whiteSpace: "pre-wrap" }}>
                {activeRevision.body}
              </div>
            </div>
          )}
        </div>
      )}

      {revisions.length > 0 && (
        <div>
          <h3 style={{ margin: "6px 0 8px", fontSize: "15px" }}>
            Revision history
          </h3>
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Title</th>
                <th>Opened by</th>
                <th>Status</th>
                <th>Published</th>
              </tr>
            </thead>
            <tbody>
              {revisions.map((rev) => (
                <tr key={rev.id}>
                  <td>#{rev.revisionNumber}</td>
                  <td>{rev.title}</td>
                  <td>{rev.authorName}</td>
                  <td>
                    <span className="badge">
                      {rev.status.toLowerCase().replace("_", " ")}
                    </span>
                  </td>
                  <td className="muted">
                    {rev.publishedAt
                      ? new Date(rev.publishedAt).toLocaleString()
                      : "Not published"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
