import { redirect } from "next/navigation";
import { PurchasesManager } from "@/features/purchases/components/purchases-manager";
import type { PurchasesTab } from "@/features/purchases/hooks/use-purchases-manager";
import { getPurchasesOverview } from "@/features/purchases/services/purchases.service";
import { getAdminSession } from "@/lib/security/action-guard";

type PurchasesPageProps = {
  searchParams: Promise<{ tab?: string }>;
};

function parseInitialTab(raw?: string): PurchasesTab {
  if (raw === "restock" || raw === "kardex" || raw === "purchases") {
    return raw;
  }
  return "purchases";
}

export default async function PurchasesPage({ searchParams }: PurchasesPageProps) {
  const session = await getAdminSession();
  if (!session) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  const initialTab = parseInitialTab(
    typeof params.tab === "string" ? params.tab : undefined
  );
  const overview = await getPurchasesOverview();
  return <PurchasesManager overview={overview} initialTab={initialTab} />;
}
