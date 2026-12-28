import { redirect } from "next/navigation";
import { DashboardView } from "@/features/dashboard/components/dashboard-view";
import {
  getDashboardDemoData,
  getDashboardLiveData,
  getDashboardSummaryCounts,
} from "@/features/dashboard/services/dashboard.service";
import { formatLimaDateTime } from "@/lib/format";
import { getSession, isAdminRole } from "@/lib/security/action-guard";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const isOwner = isAdminRole(session.role);
  const counts = await getDashboardSummaryCounts();
  const [liveData, demoData] = await Promise.all([
    getDashboardLiveData(isOwner, counts),
    Promise.resolve(getDashboardDemoData(isOwner)),
  ]);

  return (
    <DashboardView
      fullName={session.fullName ?? "equipo"}
      role={session.role}
      isOwner={isOwner}
      nowLima={formatLimaDateTime(new Date())}
      counts={counts}
      liveData={liveData}
      demoData={demoData}
    />
  );
}
