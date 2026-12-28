import { redirect } from "next/navigation";
import { UsersManager } from "@/features/users/components/users-manager";
import { listUsers } from "@/features/users/services/users.service";
import { getAdminSession } from "@/lib/security/action-guard";

export default async function UsersPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/dashboard");
  }

  const users = await listUsers();

  return (
    <UsersManager
      users={users}
      currentUserId={session.userId}
      currentUserRole={session.role}
    />
  );
}
