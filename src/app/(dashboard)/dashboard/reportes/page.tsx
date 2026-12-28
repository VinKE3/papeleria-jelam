import { redirect } from "next/navigation";
import { ReportsDashboard } from "@/features/reports/components/reports-dashboard";
import {
  getBusinessReport,
  normalizeReportRange,
} from "@/features/reports/services/reports.service";
import { getAdminSession } from "@/lib/security/action-guard";

type ReportsPageProps = {
  searchParams: Promise<{ range?: string }>;
};

export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const session = await getAdminSession();
  if (!session) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  const range = normalizeReportRange(
    typeof params.range === "string" ? params.range : undefined
  );
  const report = await getBusinessReport(range);

  return <ReportsDashboard report={report} />;
}
