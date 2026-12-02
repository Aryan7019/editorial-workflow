"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type EditorOption = {
  id: string;
  name: string;
  email: string;
};

export default function SectionCreateForm({
  editors,
  defaultOwnerId,
}: {
  editors: EditorOption[];
  defaultOwnerId: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [owningEditorId, setOwningEditorId] = useState(defaultOwnerId);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      const res = await fetch("/api/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, owningEditorId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create section.");
        return;
      }

      setName("");
      setDescription("");
      router.refresh();
    } catch {
      setError("Network error while creating section.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="stack">
      {error && <div className="alert-error">{error}</div>}

      <div className="row">
        <div className="field" style={{ flex: 1 }}>
          <label htmlFor="sec-name">Section name</label>
          <input
            id="sec-name"
            className="input"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Politics"
          />
        </div>

        <div className="field" style={{ flex: 1 }}>
          <label htmlFor="sec-owner">Owning editor</label>
          <select
            id="sec-owner"
            className="select"
            value={owningEditorId}
            onChange={(e) => setOwningEditorId(e.target.value)}
          >
            {editors.map((ed) => (
              <option key={ed.id} value={ed.id}>
                {ed.name} ({ed.email})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="sec-desc">Description</label>
        <input
          id="sec-desc"
          className="input"
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What this section covers"
        />
      </div>

      <div>
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? "Creating..." : "Create section"}
        </button>
      </div>
    </form>
  );
}
