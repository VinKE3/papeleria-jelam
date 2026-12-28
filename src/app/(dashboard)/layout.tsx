import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { AppShell } from "@/components/shared/app-shell";
import type { QuickSearchItem } from "@/components/shared/command-menu";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { getActiveUserById } from "@/features/auth/services/auth.service";
import { getBusinessNotifications } from "@/features/notifications/services/notifications.service";
import { getSession, isAdminRole } from "@/lib/security/action-guard";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  // Verificación Zero Trust contra base de datos (si fue desactivado, revoca acceso)
  const activeUser = await getActiveUserById(session.userId);
  if (!activeUser) {
    redirect("/login");
  }

  const isOwner = isAdminRole(activeUser.role);

  // Cargar alertas reales y catálogo ligero para búsqueda rápida Ctrl+K
  const [notifications, quickItemsRaw] = await Promise.all([
    getBusinessNotifications(isOwner),
    db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        salePrice: products.salePrice,
        categoryName: categories.name,
        type: products.type,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(products.isActive, true), isNull(products.deletedAt)))
      .limit(25),
  ]);

  const quickSearchItems: QuickSearchItem[] = quickItemsRaw.map((item) => ({
    id: item.id,
    name: item.name,
    sku: item.sku,
    salePrice: item.salePrice,
    categoryName: item.categoryName,
    type: item.type,
  }));

  return (
    <AppShell
      user={{
        id: activeUser.id,
        fullName: activeUser.fullName,
        username: activeUser.username,
        role: activeUser.role,
      }}
      notifications={notifications}
      quickSearchItems={quickSearchItems}
    >
      {children}
    </AppShell>
  );
}
