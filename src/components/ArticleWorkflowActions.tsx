"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ArticleStatus, UserRole } from "@prisma/client";

type Props = {
  articleId: string;
  status: ArticleStatus;
  authorId: string;
  currentUserId: string;
  currentUserRole: UserRole;
  publishAt: string | null;
  publishedAt: string | null;
};

export default function ArticleWorkflowActions({
  articleId,
  status,
  authorId,
  currentUserId,
  currentUserRole,
  publishAt,
  publishedAt,
}: Props) {
  const router = useRouter();
  const [scheduleInput, setScheduleInput] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const isEditor = currentUserRole === "EDITOR";
  const isAuthor = currentUserId === authorId;

  async function runTransition(targetStatus: ArticleStatus, scheduleAt?: string) {
    setError("");
    setBusy(true);

    try {
      const res = await fetch(`/api/articles/${articleId}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus,
          publishAt: scheduleAt || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Action failed.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while updating status.");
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
    const iso = new Date(scheduleInput).toISOString();
    runTransition("SCHEDULED", iso);
  }

  return (
    <div className="card stack">
      <div className="space-between">
        <h2 style={{ margin: 0, fontSize: "17px" }}>Workflow</h2>
        <span className="badge">{status.toLowerCase().replace("_", " ")}</span>
      </div>

      {publishAt && status === "SCHEDULED" && (
        <p className="muted" style={{ margin: 0 }}>
          Scheduled publish time:{" "}
          <strong>{new Date(publishAt).toLocaleString()}</strong>
        </p>
      )}

      {publishedAt && status === "PUBLISHED" && (
        <p className="muted" style={{ margin: 0 }}>
          Published at: <strong>{new Date(publishedAt).toLocaleString()}</strong>
        </p>
      )}

      {error && <div className="alert-error">{error}</div>}

      <div className="row" style={{ alignItems: "center" }}>
        {status === "DRAFT" && (isAuthor || isEditor) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => runTransition("IN_REVIEW")}
            className="btn btn-primary"
          >
            Submit for review
          </button>
        )}

        {status === "IN_REVIEW" && isEditor && !isAuthor && (
          <button
            type="button"
            disabled={busy}
            onClick={() => runTransition("APPROVED")}
            className="btn btn-primary"
          >
            Approve article
          </button>
        )}

        {status === "IN_REVIEW" && isAuthor && (
          <span className="muted">
            Waiting for another editor to approve (authors cannot approve their
            own work).
          </span>
        )}

        {status === "IN_REVIEW" && !isEditor && !isAuthor && (
          <span className="muted">Waiting for an editor to approve.</span>
        )}

        {status === "APPROVED" && isEditor && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => runTransition("PUBLISHED")}
              className="btn btn-primary"
            >
              Publish now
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
                Schedule
              </button>
            </form>
          </>
        )}

        {status === "APPROVED" && !isEditor && (
          <span className="muted">
            Approved. Waiting for an editor to schedule or publish.
          </span>
        )}

        {status === "SCHEDULED" && isEditor && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => runTransition("PUBLISHED")}
              className="btn btn-primary"
            >
              Publish now
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runTransition("APPROVED")}
              className="btn"
            >
              Unpublish to Approved
            </button>
          </>
        )}

        {status === "SCHEDULED" && !isEditor && (
          <span className="muted">
            Scheduled. Only editors can publish or unpublish.
          </span>
        )}

        {status === "PUBLISHED" && isEditor && (
          <button
            type="button"
            disabled={busy}
            onClick={() => runTransition("APPROVED")}
            className="btn btn-danger"
          >
            Unpublish to Approved
          </button>
        )}
      </div>
    </div>
  );
}
