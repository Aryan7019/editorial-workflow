"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type SectionOption = {
  id: string;
  name: string;
};

type CreateProps = {
  mode: "create";
  sections: SectionOption[];
  defaultSectionId?: string;
};

type EditProps = {
  mode: "edit";
  articleId: string;
  initialTitle: string;
  initialBody: string;
};

export default function ArticleForm(props: CreateProps | EditProps) {
  const router = useRouter();
  const [title, setTitle] = useState(
    props.mode === "edit" ? props.initialTitle : ""
  );
  const [body, setBody] = useState(
    props.mode === "edit" ? props.initialBody : ""
  );
  const [sectionId, setSectionId] = useState(
    props.mode === "create"
      ? props.defaultSectionId || props.sections[0]?.id || ""
      : ""
  );
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);

    try {
      if (props.mode === "create") {
        const res = await fetch("/api/articles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sectionId, title, body }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not create article.");
          return;
        }
        router.push(`/articles/${data.article.id}`);
        router.refresh();
      } else {
        const res = await fetch(`/api/articles/${props.articleId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, body }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not save article.");
          return;
        }
        setMessage(
          data.returnedToReview
            ? "Saved. Because content changed, status returned to In Review."
            : "Article saved."
        );
        router.refresh();
      }
    } catch {
      setError("Network error while saving article.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="stack">
      {error && <div className="alert-error">{error}</div>}
      {message && <div className="alert-success">{message}</div>}

      {props.mode === "create" && (
        <div className="field">
          <label htmlFor="article-section">Section</label>
          <select
            id="article-section"
            className="select"
            value={sectionId}
            onChange={(e) => setSectionId(e.target.value)}
            required
          >
            {props.sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="field">
        <label htmlFor="article-title">Title</label>
        <input
          id="article-title"
          className="input"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Article headline"
        />
      </div>

      <div className="field">
        <label htmlFor="article-body">Body</label>
        <textarea
          id="article-body"
          className="textarea"
          required
          rows={10}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write the article content here..."
        />
      </div>

      <div>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving
            ? "Saving..."
            : props.mode === "create"
            ? "Create draft"
            : "Save changes"}
        </button>
      </div>
    </form>
  );
}
