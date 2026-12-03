import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getOverdueAlerts } from "@/lib/alerts";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const alerts = await getOverdueAlerts(auth.user);
  return NextResponse.json({ alerts, count: alerts.length });
}
