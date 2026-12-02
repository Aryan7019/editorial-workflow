import Link from "next/link";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/auth";
import SectionCreateForm from "@/components/SectionCreateForm";

export const dynamic = "force-dynamic";

export default async function SectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string }>;
}) {
  const user = await requirePageUser();
  const params = await searchParams;
  const showArchived = user.role === "EDITOR" && params.archived === "1";

  const sections = await db.section.findMany({
    where:
      user.role === "EDITOR"
        ? showArchived
          ? {}
          : { isArchived: false }
        : {
            isArchived: false,
            writers: { some: { userId: user.id } },
          },
    orderBy: [{ isArchived: "asc" }, { name: "asc" }],
    include: {
      owningEditor: { select: { id: true, name: true, email: true } },
      _count: { select: { writers: true, articles: true } },
    },
  });

  const editors =
    user.role === "EDITOR"
      ? await db.user.findMany({
          where: { role: "EDITOR" },
          select: { id: true, name: true, email: true },
          orderBy: { name: "asc" },
        })
      : [];

  return (
    <div className="stack">
      <div className="space-between">
        <div>
          <h1 style={{ margin: 0 }}>
            {user.role === "EDITOR" ? "Sections" : "My Assigned Sections"}
          </h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {user.role === "EDITOR"
              ? "Manage newsroom sections and writer assignments."
              : "Sections you are currently assigned to write for."}
          </p>
        </div>

        {user.role === "EDITOR" && (
          <div>
            {showArchived ? (
              <Link href="/sections" className="btn">
                Hide archived
              </Link>
            ) : (
              <Link href="/sections?archived=1" className="btn">
                Show archived
              </Link>
            )}
          </div>
        )}
      </div>

      {user.role === "EDITOR" && (
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: "17px" }}>New section</h2>
          <SectionCreateForm editors={editors} defaultOwnerId={user.id} />
        </div>
      )}

      <div className="card">
        {sections.length === 0 ? (
          <p className="muted">
            {user.role === "EDITOR"
              ? "No sections found."
              : "You are not assigned to any sections yet."}
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Owning editor</th>
                <th>Writers</th>
                <th>Articles</th>
                {showArchived && <th>State</th>}
              </tr>
            </thead>
            <tbody>
              {sections.map((section) => (
                <tr key={section.id}>
                  <td>
                    <Link href={`/sections/${section.id}`}>
                      <strong>{section.name}</strong>
                    </Link>
                  </td>
                  <td>{section.description}</td>
                  <td>{section.owningEditor.name}</td>
                  <td>{section._count.writers}</td>
                  <td>{section._count.articles}</td>
                  {showArchived && (
                    <td>
                      {section.isArchived ? (
                        <span className="badge badge-archived">archived</span>
                      ) : (
                        <span className="badge">active</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
