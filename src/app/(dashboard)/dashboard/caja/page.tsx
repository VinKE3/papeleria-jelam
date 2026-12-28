import { redirect } from "next/navigation";
import { CashManager } from "@/features/cash/components/cash-manager";
import { getCashOverview } from "@/features/cash/services/cash.service";
import { getSession, isAdminRole } from "@/lib/security/action-guard";

export default async function CashPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const isOwner = isAdminRole(session.role);
  const overview = await getCashOverview();

  return <CashManager overview={overview} isOwner={isOwner} />;
}
