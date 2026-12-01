import { requirePageUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requirePageUser();

  return (
    <div className="card">
      <h1 style={{ marginTop: 0 }}>Dashboard</h1>
      <p>
        Signed in as <strong>{user.name}</strong> ({user.email}) — role:{" "}
        <span className="badge">{user.role.toLowerCase()}</span>
      </p>
      <p className="muted">
        Dashboard stats and workflow views will be filled in over the next steps.
      </p>
    </div>
  );
}
