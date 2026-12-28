import { and, desc, eq, gte, isNull, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  cashRegisters,
  products,
  sales,
  stockMovements,
} from "@/db/schema";
import { formatLimaDateTime, formatPEN } from "@/lib/format";

export type NotificationTone = "critical" | "warning" | "info";

export type AppNotification = {
  id: string;
  /** Cambia cuando varían los datos, así la alerta vuelve a aparecer como no leída si ocurre algo nuevo */
  fingerprint: string;
  title: string;
  description: string;
  tone: NotificationTone;
  href: string;
  actionLabel: string;
  timeLabel?: string;
};

const limaDateKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Lima",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getLimaTodayStartUtc(): Date {
  const todayKey = limaDateKeyFmt.format(new Date());
  const [y, m, d] = todayKey.split("-").map((v) => Number.parseInt(v, 10));
  // America/Lima es UTC-5 fijo
  return new Date(Date.UTC(y, m - 1, d, 5, 0, 0));
}

function summarizeNames(names: string[], max = 3): string {
  if (names.length <= max) return names.join(", ");
  return `${names.slice(0, max).join(", ")} y ${names.length - max} más`;
}

export async function getBusinessNotifications(
  isOwner: boolean
): Promise<AppNotification[]> {
  const todayStart = getLimaTodayStartUtc();
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [openRegisters, alertProducts, voidedToday, recentWastes, lastClosed] =
    await Promise.all([
      db
        .select({
          id: cashRegisters.id,
          openedAt: cashRegisters.openedAt,
        })
        .from(cashRegisters)
        .where(and(eq(cashRegisters.status, "open"), isNull(cashRegisters.deletedAt)))
        .orderBy(desc(cashRegisters.openedAt))
        .limit(1),
      db
        .select({
          id: products.id,
          name: products.name,
          stock: products.stock,
          minStock: products.minStock,
        })
        .from(products)
        .where(
          and(
            eq(products.type, "product"),
            eq(products.isActive, true),
            isNull(products.deletedAt),
            lte(products.stock, products.minStock)
          )
        )
        .orderBy(products.stock, products.name),
      isOwner
        ? db
            .select({
              id: sales.id,
              ticketNumber: sales.ticketNumber,
              total: sales.total,
              voidedAt: sales.voidedAt,
            })
            .from(sales)
            .where(
              and(
                eq(sales.status, "voided"),
                isNull(sales.deletedAt),
                gte(sales.createdAt, todayStart)
              )
            )
            .orderBy(desc(sales.createdAt))
            .limit(10)
        : Promise.resolve([]),
      isOwner
        ? db
            .select({
              id: stockMovements.id,
              productName: products.name,
              quantityDelta: stockMovements.quantityDelta,
              createdAt: stockMovements.createdAt,
            })
            .from(stockMovements)
            .innerJoin(products, eq(stockMovements.productId, products.id))
            .where(
              and(
                eq(stockMovements.type, "waste"),
                gte(stockMovements.createdAt, sevenDaysAgo)
              )
            )
            .orderBy(desc(stockMovements.createdAt))
            .limit(10)
        : Promise.resolve([]),
      isOwner
        ? db
            .select({
              id: cashRegisters.id,
              difference: cashRegisters.difference,
              closedAt: cashRegisters.closedAt,
            })
            .from(cashRegisters)
            .where(and(eq(cashRegisters.status, "closed"), isNull(cashRegisters.deletedAt)))
            .orderBy(desc(cashRegisters.closedAt))
            .limit(1)
        : Promise.resolve([]),
    ]);

  const notifications: AppNotification[] = [];

  // 1. Estado de Caja Chica
  const openReg = openRegisters[0];
  if (!openReg) {
    const todayKey = limaDateKeyFmt.format(new Date());
    notifications.push({
      id: "cash-closed",
      fingerprint: `cash-closed:${todayKey}`,
      title: "Caja chica cerrada",
      description: "Abre el turno del día para poder registrar ventas en el POS.",
      tone: "warning",
      href: "/dashboard/caja",
      actionLabel: "Abrir caja",
    });
  } else {
    const hoursOpen = (Date.now() - openReg.openedAt.getTime()) / (1000 * 60 * 60);
    if (hoursOpen >= 12) {
      const roundedHours = Math.floor(hoursOpen);
      notifications.push({
        id: "cash-long-shift",
        fingerprint: `cash-long:${openReg.id}:${Math.floor(roundedHours / 6)}`,
        title: `Turno abierto hace ${roundedHours} h`,
        description: "Recuerda realizar el cierre y arqueo al terminar la jornada.",
        tone: "warning",
        href: "/dashboard/caja",
        actionLabel: "Ir al cierre",
        timeLabel: formatLimaDateTime(openReg.openedAt),
      });
    }
  }

  // 2. Productos agotados (crítico)
  const outOfStock = alertProducts.filter((p) => p.stock <= 0);
  if (outOfStock.length > 0) {
    const sig = outOfStock.map((p) => `${p.id}:${p.stock}`).join(",");
    notifications.push({
      id: "out-of-stock",
      fingerprint: `out-of-stock:${sig}`,
      title: `${outOfStock.length} producto(s) agotado(s)`,
      description: summarizeNames(outOfStock.map((p) => p.name)),
      tone: "critical",
      href: isOwner
        ? "/dashboard/compras?tab=restock"
        : "/dashboard/productos?stock=out",
      actionLabel: isOwner ? "Reponer en Compras" : "Ver en Productos",
    });
  }

  // 3. Productos con stock bajo (alerta)
  const lowStock = alertProducts.filter((p) => p.stock > 0);
  if (lowStock.length > 0) {
    const sig = lowStock.map((p) => `${p.id}:${p.stock}`).join(",");
    notifications.push({
      id: "low-stock",
      fingerprint: `low-stock:${sig}`,
      title: `${lowStock.length} producto(s) con stock bajo`,
      description: summarizeNames(lowStock.map((p) => `${p.name} (${p.stock})`)),
      tone: "warning",
      href: isOwner
        ? "/dashboard/compras?tab=restock"
        : "/dashboard/productos?stock=low",
      actionLabel: isOwner ? "Ver Por reponer" : "Ver en Productos",
    });
  }

  // 4. Alertas exclusivas de Dueños
  if (isOwner) {
    // Ventas anuladas hoy
    if (voidedToday.length > 0) {
      const codes = voidedToday.map(
        (v) => `T-${String(v.ticketNumber).padStart(4, "0")}`
      );
      const totalVoided = voidedToday.reduce(
        (acc, v) => acc + Number.parseFloat(v.total),
        0
      );
      notifications.push({
        id: "voided-today",
        fingerprint: `voided-today:${codes.join(",")}`,
        title: `${voidedToday.length} venta(s) anulada(s) hoy`,
        description: `${summarizeNames(codes)} por ${formatPEN(totalVoided)}`,
        tone: "info",
        href: "/dashboard/pos",
        actionLabel: "Revisar en POS",
        timeLabel: voidedToday[0]?.voidedAt
          ? formatLimaDateTime(voidedToday[0].voidedAt)
          : undefined,
      });
    }

    // Mermas recientes (7 días)
    if (recentWastes.length > 0) {
      const totalUnits = recentWastes.reduce(
        (acc, w) => acc + Math.abs(w.quantityDelta),
        0
      );
      notifications.push({
        id: "recent-waste",
        fingerprint: `waste:${recentWastes.map((w) => w.id).join(",")}`,
        title: `Mermas recientes: ${totalUnits} und.`,
        description: summarizeNames(
          recentWastes.map((w) => `${w.productName} (${Math.abs(w.quantityDelta)})`)
        ),
        tone: "info",
        href: "/dashboard/compras?tab=kardex",
        actionLabel: "Ver Kardex",
        timeLabel: recentWastes[0]?.createdAt
          ? formatLimaDateTime(recentWastes[0].createdAt)
          : undefined,
      });
    }

    // Último cierre con diferencia
    const last = lastClosed[0];
    if (last && last.difference !== null) {
      const diff = Number.parseFloat(last.difference);
      if (Math.abs(diff) >= 0.01) {
        notifications.push({
          id: "last-close-diff",
          fingerprint: `close-diff:${last.id}`,
          title:
            diff > 0
              ? `Último cierre con sobrante (+${formatPEN(diff)})`
              : `Último cierre con faltante (-${formatPEN(Math.abs(diff))})`,
          description: "Revisa el historial de arqueos diarios en Caja Chica.",
          tone: "warning",
          href: "/dashboard/caja",
          actionLabel: "Ver historial",
          timeLabel: last.closedAt ? formatLimaDateTime(last.closedAt) : undefined,
        });
      }
    }
  }

  return notifications;
}
