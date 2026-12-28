import { redirect } from "next/navigation";
import { and, count, eq, isNull, lte } from "drizzle-orm";
import { AppShell, type ShellNotification } from "@/components/shared/app-shell";
import type { QuickSearchItem } from "@/components/shared/command-menu";
import { db } from "@/db";
import { cashRegisters, categories, products } from "@/db/schema";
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

  // Verificación Zero Trust contra base de datos (si fue desactivado, revoca acceso)
  const activeUser = await getActiveUserById(session.userId);
  if (!activeUser) {
    redirect("/login");
  }

  // Cargar alertas reales y catálogo ligero para búsqueda rápida Ctrl+K
  const [[openRegister], [lowStock], quickItemsRaw] = await Promise.all([
    db
      .select({ value: count() })
      .from(cashRegisters)
      .where(and(eq(cashRegisters.status, "open"), isNull(cashRegisters.deletedAt))),
    db
      .select({ value: count() })
      .from(products)
      .where(
        and(
          eq(products.type, "product"),
          eq(products.isActive, true),
          isNull(products.deletedAt),
          lte(products.stock, products.minStock)
        )
      ),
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
      .limit(20),
  ]);

  const notifications: ShellNotification[] = [];
  if ((openRegister?.value ?? 0) === 0) {
    notifications.push({
      id: "cash-closed",
      title: "Caja chica cerrada",
      description:
        "Aún no hay un turno abierto hoy. Se activará en el Módulo 3 (Caja Chica).",
      tone: "info",
    });
  }
  if ((lowStock?.value ?? 0) > 0) {
    notifications.push({
      id: "low-stock",
      title: `${lowStock.value} producto(s) con stock bajo`,
      description: "Revisa la reposición para ir al mayorista.",
      tone: "warning",
    });
  }
  notifications.push({
    id: "module-2-next",
    title: "Siguiente paso: Módulo 2",
    description: "Catálogo completo con lector de código de barras y alta rápida.",
    tone: "info",
  });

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
