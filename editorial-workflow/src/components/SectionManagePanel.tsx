"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type UserOption = {
  id: string;
  name: string;
  email: string;
};

type Props = {
  section: {
    id: string;
    name: string;
    description: string;
    owningEditorId: string;
    isArchived: boolean;
  };
  editors: UserOption[];
  assignedWriters: UserOption[];
  allWriters: UserOption[];
};

export default function SectionManagePanel({
  section,
  editors,
  assignedWriters,
  allWriters,
}: Props) {
  const router = useRouter();
  const [name, setName] = useState(section.name);
  const [description, setDescription] = useState(section.description);
  const [owningEditorId, setOwningEditorId] = useState(section.owningEditorId);

  const assignedIds = new Set(assignedWriters.map((w) => w.id));
  const unassignedWriters = allWriters.filter((w) => !assignedIds.has(w.id));
  const [selectedWriterId, setSelectedWriterId] = useState(
    unassignedWriters[0]?.id || ""
  );

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);

    try {
      const res = await fetch(`/api/sections/${section.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description, owningEditorId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update section.");
        return;
      }
      setMessage("Section updated.");
      router.refresh();
    } catch {
      setError("Network error while updating section.");
    } finally {
      setBusy(false);
    }
  }

  async function handleArchiveToggle() {
    setError("");
    setMessage("");
    setBusy(true);

    try {
      const res = await fetch(`/api/sections/${section.id}/archive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: !section.isArchived }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update archive state.");
        return;
      }
      setMessage(
        section.isArchived ? "Section restored." : "Section archived."
      );
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAssignWriter(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedWriterId) return;
    setError("");
    setMessage("");
    setBusy(true);

    try {
      const res = await fetch(`/api/sections/${section.id}/writers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: selectedWriterId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not assign writer.");
        return;
      }
      const nextUnassigned = unassignedWriters.filter(
        (w) => w.id !== selectedWriterId
      );
      setSelectedWriterId(nextUnassigned[0]?.id || "");
      setMessage("Writer assigned.");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveWriter(userId: string) {
    setError("");
    setMessage("");
    setBusy(true);

    try {
      const res = await fetch(
        `/api/sections/${section.id}/writers?userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not remove writer.");
        return;
      }
      setMessage("Writer removed.");
      router.refresh();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      {error && <div className="alert-error">{error}</div>}
      {message && <div className="alert-success">{message}</div>}

      <div className="card">
        <div className="space-between" style={{ marginBottom: "12px" }}>
          <h2 style={{ margin: 0, fontSize: "17px" }}>Edit section</h2>
          <button
            type="button"
            disabled={busy}
            onClick={handleArchiveToggle}
            className={section.isArchived ? "btn btn-primary" : "btn btn-danger"}
          >
            {section.isArchived ? "Restore section" : "Archive section"}
          </button>
        </div>

        <form onSubmit={handleSave} className="stack">
          <div className="row">
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="edit-name">Name</label>
              <input
                id="edit-name"
                className="input"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="edit-owner">Owning editor</label>
              <select
                id="edit-owner"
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
            <label htmlFor="edit-desc">Description</label>
            <input
              id="edit-desc"
              className="input"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div>
            <button type="submit" disabled={busy} className="btn btn-primary">
              Save changes
            </button>
          </div>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0, fontSize: "17px" }}>Assigned writers</h2>

        {unassignedWriters.length > 0 ? (
          <form
            onSubmit={handleAssignWriter}
            className="row"
            style={{ marginBottom: "14px", alignItems: "flex-end" }}
          >
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="add-writer">Add writer to section</label>
              <select
                id="add-writer"
                className="select"
                value={selectedWriterId}
                onChange={(e) => setSelectedWriterId(e.target.value)}
              >
                {unassignedWriters.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.email})
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={busy} className="btn btn-primary">
              Assign writer
            </button>
          </form>
        ) : (
          <p className="muted">All writers are already assigned to this section.</p>
        )}

        {assignedWriters.length === 0 ? (
          <p className="muted">No writers assigned yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th style={{ width: "120px" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {assignedWriters.map((w) => (
                <tr key={w.id}>
                  <td>{w.name}</td>
                  <td className="muted">{w.email}</td>
                  <td>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoveWriter(w.id)}
                      className="btn"
                    >
                      Remove
                    </button>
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
