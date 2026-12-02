"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ArticleStatus, TimelineEventType, UserRole } from "@prisma/client";

export type TimelineItem = {
  id: string;
  eventType: TimelineEventType;
  actorName: string;
  actorRole: UserRole;
  oldStatus: ArticleStatus | null;
  newStatus: ArticleStatus | null;
  revisionNumber: number | null;
  comment: string | null;
  note: string | null;
  createdAt: string;
};

function formatStatus(status: ArticleStatus | null) {
  if (!status) return "";
  return status.toLowerCase().replace("_", " ");
}

function describeEvent(item: TimelineItem): string {
  const revLabel = item.revisionNumber ? `revision #${item.revisionNumber}` : "revision";
  switch (item.eventType) {
    case "ARTICLE_CREATED":
      return `Created article as ${formatStatus(item.newStatus)}`;
    case "STATUS_CHANGED":
      return `Changed status from ${formatStatus(item.oldStatus)} to ${formatStatus(item.newStatus)}`;
    case "REVISION_OPENED":
      return `Opened ${revLabel}`;
    case "REVISION_STATUS_CHANGED":
      return `Moved ${revLabel} from ${formatStatus(item.oldStatus)} to ${formatStatus(item.newStatus)}`;
    case "REVISION_PUBLISHED":
      return `Published ${revLabel} (live article content updated)`;
    case "COMMENT_ADDED":
      return "Left a comment";
  }
}

export default function ArticleTimeline({
  articleId,
  events,
  canComment,
}: {
  articleId: string;
  events: TimelineItem[];
  canComment: boolean;
}) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    setError("");
    setSaving(true);

    try {
      const res = await fetch(`/api/articles/${articleId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not post comment.");
        return;
      }
      setComment("");
      router.refresh();
    } catch {
      setError("Network error while posting comment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card stack">
      <div>
        <h2 style={{ margin: 0, fontSize: "17px" }}>
          Timeline ({events.length})
        </h2>
        <p className="muted" style={{ margin: "4px 0 0" }}>
          Permanent audit log. Entries cannot be edited or deleted.
        </p>
      </div>

      {events.length === 0 ? (
        <p className="muted">No timeline entries yet.</p>
      ) : (
        <div className="stack" style={{ gap: "10px" }}>
          {events.map((item) => (
            <div
              key={item.id}
              style={{
                borderLeft: "3px solid #cbd5e1",
                paddingLeft: "12px",
                paddingTop: "2px",
                paddingBottom: "2px",
              }}
            >
              <div style={{ fontSize: "14px" }}>
                <strong>{item.actorName}</strong>{" "}
                <span className="badge">{item.actorRole.toLowerCase()}</span>{" "}
                — {describeEvent(item)}
              </div>
              {item.comment && (
                <div
                  style={{
                    marginTop: "6px",
                    padding: "8px 10px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "4px",
                    whiteSpace: "pre-wrap",
                    fontSize: "14px",
                  }}
                >
                  {item.comment}
                </div>
              )}
              {item.note && item.eventType !== "REVISION_OPENED" && (
                <div className="muted" style={{ fontSize: "13px", marginTop: "2px" }}>
                  {item.note}
                </div>
              )}
              <div className="muted" style={{ fontSize: "12px", marginTop: "2px" }}>
                {new Date(item.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}

      {canComment && (
        <form
          onSubmit={handleAddComment}
          className="stack"
          style={{
            borderTop: "1px solid #e2e8f0",
            paddingTop: "12px",
            marginTop: "4px",
          }}
        >
          {error && <div className="alert-error">{error}</div>}
          <div className="field">
            <label htmlFor="new-comment">Add comment</label>
            <textarea
              id="new-comment"
              className="textarea"
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Leave an editorial note or feedback..."
            />
          </div>
          <div>
            <button type="submit" disabled={saving} className="btn btn-primary">
              {saving ? "Posting..." : "Post comment"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
