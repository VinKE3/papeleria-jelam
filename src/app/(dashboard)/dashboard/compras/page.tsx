import { redirect } from "next/navigation";
import { PurchasesManager } from "@/features/purchases/components/purchases-manager";
import { getPurchasesOverview } from "@/features/purchases/services/purchases.service";
import { getAdminSession } from "@/lib/security/action-guard";

export default async function PurchasesPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/dashboard");
  }

  const overview = await getPurchasesOverview();
  return <PurchasesManager overview={overview} />;
}
