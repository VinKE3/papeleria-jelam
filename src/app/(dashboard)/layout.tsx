import { redirect } from "next/navigation";
import { AppShell } from "@/components/shared/app-shell";
import { getActiveUserById } from "@/features/auth/services/auth.service";
import { getSession } from "@/lib/security/action-guard";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  // Verificación Zero Trust contra base de datos (si el usuario fue desactivado, revoca el acceso)
  const activeUser = await getActiveUserById(session.userId);
  if (!activeUser) {
    redirect("/login");
  }

  return (
    <AppShell
      user={{
        id: activeUser.id,
        fullName: activeUser.fullName,
        username: activeUser.username,
        role: activeUser.role,
      }}
    >
      {children}
    </AppShell>
  );
}
