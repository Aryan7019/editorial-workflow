import Link from "next/link";
import { requirePageUser } from "@/lib/auth";
import { getOverdueAlerts } from "@/lib/alerts";
import AlertsListClient from "@/components/AlertsListClient";

export const dynamic = "force-dynamic";

export default async function AlertsPage() {
  const user = await requirePageUser();
  const alerts = await getOverdueAlerts(user);

  const serialized = alerts.map((a) => ({
    id: a.id,
    title: a.title,
    publishAt: a.publishAt.toISOString(),
    sectionId: a.sectionId,
    sectionName: a.sectionName,
    authorName: a.authorName,
  }));

  return (
    <div className="stack">
      <div className="space-between">
        <div>
          <h1 style={{ margin: 0 }}>Overdue Publish Alerts</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Scheduled articles whose publish time has passed while still not
            published ({serialized.length}).
          </p>
        </div>
        <Link href="/articles?status=SCHEDULED" className="btn">
          View all scheduled
        </Link>
      </div>

      <div className="card">
        <AlertsListClient
          alerts={serialized}
          isEditor={user.role === "EDITOR"}
        />
      </div>
    </div>
  );
}
