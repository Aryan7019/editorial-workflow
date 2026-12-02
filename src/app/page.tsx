import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getDashboardData } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requirePageUser();
  const data = await getDashboardData(user);

  const maxStatusCount = Math.max(
    1,
    ...data.byStatus.map((item) => item.count)
  );
  const maxSectionCount = Math.max(
    1,
    ...data.bySection.map((item) => item.count)
  );
  const maxWeeklyCount = Math.max(
    1,
    ...data.weeklyPublished.map((w) => w.count)
  );

  return (
    <div className="stack">
      <div className="space-between">
        <div>
          <h1 style={{ margin: 0 }}>Dashboard</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Signed in as <strong>{user.name}</strong> (
            {user.role.toLowerCase()}).{" "}
            {user.role === "WRITER"
              ? "Counts reflect sections you are assigned to."
              : "Counts cover all active newsroom sections."}
          </p>
        </div>
        <Link href="/articles/new" className="btn btn-primary">
          New article
        </Link>
      </div>

      <div className="kpi-grid">
        <Link href="/articles?status=IN_REVIEW" className="kpi-card">
          <div className="muted">In review</div>
          <div className="kpi-value">{data.kpis.inReview}</div>
        </Link>

        <Link href="/articles?status=SCHEDULED" className="kpi-card">
          <div className="muted">Scheduled this week</div>
          <div className="kpi-value">{data.kpis.scheduledThisWeek}</div>
        </Link>

        <Link href="/articles?status=PUBLISHED" className="kpi-card">
          <div className="muted">Published this week</div>
          <div className="kpi-value">{data.kpis.publishedThisWeek}</div>
        </Link>

        <Link href="/articles?status=DRAFT" className="kpi-card">
          <div className="muted">Open drafts</div>
          <div className="kpi-value">{data.kpis.openDrafts}</div>
        </Link>
      </div>

      <div className="grid-two">
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: "17px" }}>Articles by status</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Count</th>
                <th>Share</th>
              </tr>
            </thead>
            <tbody>
              {data.byStatus.map((row) => (
                <tr key={row.status}>
                  <td>
                    <Link href={`/articles?status=${row.status}`}>
                      {row.status.toLowerCase().replace("_", " ")}
                    </Link>
                  </td>
                  <td>{row.count}</td>
                  <td>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: `${Math.round((row.count / maxStatusCount) * 100)}%`,
                        }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: "17px" }}>Articles by section</h2>
          {data.bySection.length === 0 ? (
            <p className="muted">No active sections visible.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Section</th>
                  <th>Count</th>
                  <th>Share</th>
                </tr>
              </thead>
              <tbody>
                {data.bySection.map((sec) => (
                  <tr key={sec.id}>
                    <td>
                      <Link href={`/sections/${sec.id}`}>{sec.name}</Link>
                    </td>
                    <td>{sec.count}</td>
                    <td>
                      <div className="bar-track">
                        <div
                          className="bar-fill"
                          style={{
                            width: `${Math.round((sec.count / maxSectionCount) * 100)}%`,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0, fontSize: "17px" }}>
          Articles published per week (last 8 weeks)
        </h2>
        <div className="chart-row">
          {data.weeklyPublished.map((week) => {
            const pct =
              week.count === 0
                ? 0
                : Math.max(8, Math.round((week.count / maxWeeklyCount) * 100));
            return (
              <div key={week.weekStartIso} className="chart-col">
                <span style={{ fontSize: "13px", fontWeight: 600 }}>
                  {week.count}
                </span>
                <div
                  className="chart-bar"
                  style={{
                    height: `${pct}%`,
                    background: week.count === 0 ? "#cbd5e1" : "#1d4ed8",
                  }}
                  title={`Week of ${week.weekStartIso}: ${week.count} published`}
                />
              </div>
            );
          })}
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(8, 1fr)",
            gap: "10px",
            marginTop: "6px",
            textAlign: "center",
          }}
        >
          {data.weeklyPublished.map((week) => (
            <span
              key={week.weekStartIso}
              className="muted"
              style={{ fontSize: "12px" }}
            >
              {week.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
