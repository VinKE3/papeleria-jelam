import { redirect } from "next/navigation";
import { PosTerminal } from "@/features/pos/components/pos-terminal";
import { getPosInitialData } from "@/features/pos/services/pos.service";
import { getSession, isAdminRole } from "@/lib/security/action-guard";

export default async function PosPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const isOwner = isAdminRole(session.role);
  const data = await getPosInitialData();

  return <PosTerminal data={data} isOwner={isOwner} />;
}
