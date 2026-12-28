import { and, count, desc, eq, gte, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  cashRegisters,
  categories,
  products,
  saleItems,
  sales,
  users,
} from "@/db/schema";
import { formatLimaDateTime, formatPEN } from "@/lib/format";
import type {
  ActivityItem,
  DashboardDataPayload,
  DashboardKpi,
  DashboardSummaryCounts,
  RecentSaleRow,
  RevenuePoint,
  TopProductItem,
} from "../types/dashboard.types";

const PAYMENT_SHORT_LABELS = {
  cash: "Efectivo",
  yape: "Yape",
  plin: "Plin",
  transfer: "Transferencia",
  card: "Tarjeta",
  mixed: "Mixto",
} as const;

const limaDateKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Lima",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const limaMonthKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Lima",
  year: "numeric",
  month: "2-digit",
});

const limaMonthLabelFmt = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  month: "short",
});

const limaDayLabelFmt = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  weekday: "short",
});

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export async function getDashboardSummaryCounts(): Promise<DashboardSummaryCounts> {
  const [[usersCount], [categoriesCount], [productsCount], [salesCount]] =
    await Promise.all([
      db
        .select({ value: count() })
        .from(users)
        .where(and(eq(users.isActive, true), isNull(users.deletedAt))),
      db
        .select({ value: count() })
        .from(categories)
        .where(and(eq(categories.isActive, true), isNull(categories.deletedAt))),
      db
        .select({ value: count() })
        .from(products)
        .where(and(eq(products.isActive, true), isNull(products.deletedAt))),
      db
        .select({ value: count() })
        .from(sales)
        .where(isNull(sales.deletedAt)),
    ]);

  return {
    activeUsers: usersCount?.value ?? 0,
    activeCategories: categoriesCount?.value ?? 0,
    activeProducts: productsCount?.value ?? 0,
    totalSalesCount: salesCount?.value ?? 0,
  };
}

export async function getDashboardLiveData(
  isOwner: boolean,
  counts: DashboardSummaryCounts
): Promise<DashboardDataPayload> {
  const todayKey = limaDateKeyFmt.format(new Date());
  const [y, m, d] = todayKey.split("-").map((v) => Number.parseInt(v, 10));
  const sixMonthsStart = new Date(Date.UTC(y, m - 6, 1, 5, 0, 0));
  const thirtyDaysStart = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [recentSalesRaw, openRegister, seriesSalesRaw, topItemsRaw] = await Promise.all([
    db
      .select({
        id: sales.id,
        ticketNumber: sales.ticketNumber,
        status: sales.status,
        paymentMethod: sales.paymentMethod,
        total: sales.total,
        totalProfit: sales.totalProfit,
        cashReceived: sales.cashReceived,
        changeGiven: sales.changeGiven,
        createdAt: sales.createdAt,
        cashierName: users.fullName,
      })
      .from(sales)
      .leftJoin(users, eq(sales.userId, users.id))
      .where(isNull(sales.deletedAt))
      .orderBy(desc(sales.createdAt))
      .limit(200),
    db
      .select({ openingAmount: cashRegisters.openingAmount, status: cashRegisters.status })
      .from(cashRegisters)
      .where(and(eq(cashRegisters.status, "open"), isNull(cashRegisters.deletedAt)))
      .limit(1),
    db
      .select({
        total: sales.total,
        totalProfit: sales.totalProfit,
        createdAt: sales.createdAt,
      })
      .from(sales)
      .where(
        and(
          eq(sales.status, "completed"),
          isNull(sales.deletedAt),
          gte(sales.createdAt, sixMonthsStart)
        )
      ),
    db
      .select({
        productId: saleItems.productId,
        productName: saleItems.productName,
        quantity: saleItems.quantity,
        lineTotal: saleItems.lineTotal,
        categoryName: categories.name,
      })
      .from(saleItems)
      .innerJoin(sales, eq(saleItems.saleId, sales.id))
      .leftJoin(products, eq(saleItems.productId, products.id))
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(
        and(
          eq(sales.status, "completed"),
          isNull(sales.deletedAt),
          gte(sales.createdAt, thirtyDaysStart)
        )
      ),
  ]);

  // Agrupar últimos 6 meses en hora America/Lima
  const monthBuckets = new Map<string, { label: string; revenue: number; profit: number }>();
  for (let i = 5; i >= 0; i -= 1) {
    const ref = new Date(Date.UTC(y, m - 1 - i, 15, 12, 0, 0));
    const key = limaMonthKeyFmt.format(ref);
    const labelRaw = limaMonthLabelFmt.format(ref).replace(".", "");
    const label = labelRaw.charAt(0).toUpperCase() + labelRaw.slice(1);
    monthBuckets.set(key, { label, revenue: 0, profit: 0 });
  }

  // Agrupar últimos 7 días en hora America/Lima
  const dayBuckets = new Map<string, { label: string; revenue: number; profit: number }>();
  for (let i = 6; i >= 0; i -= 1) {
    const ref = new Date(Date.UTC(y, m - 1, d - i, 12, 0, 0));
    const key = limaDateKeyFmt.format(ref);
    const labelRaw =
      i === 0 ? "Hoy" : limaDayLabelFmt.format(ref).replace(".", "");
    const label = labelRaw.charAt(0).toUpperCase() + labelRaw.slice(1);
    dayBuckets.set(key, { label, revenue: 0, profit: 0 });
  }

  for (const row of seriesSalesRaw) {
    const rev = Number.parseFloat(row.total);
    const prof = Number.parseFloat(row.totalProfit);
    const mKey = limaMonthKeyFmt.format(row.createdAt);
    const dKey = limaDateKeyFmt.format(row.createdAt);

    const mBucket = monthBuckets.get(mKey);
    if (mBucket) {
      mBucket.revenue += rev;
      mBucket.profit += prof;
    }

    const dBucket = dayBuckets.get(dKey);
    if (dBucket) {
      dBucket.revenue += rev;
      dBucket.profit += prof;
    }
  }

  const monthlySeries: RevenuePoint[] = Array.from(monthBuckets.values()).map((b) => ({
    label: b.label,
    revenue: round2(b.revenue),
    ...(isOwner ? { profit: round2(b.profit) } : {}),
  }));

  const weeklySeries: RevenuePoint[] = Array.from(dayBuckets.values()).map((b) => ({
    label: b.label,
    revenue: round2(b.revenue),
    ...(isOwner ? { profit: round2(b.profit) } : {}),
  }));

  // Top 5 productos en vivo (últimos 30 días)
  const topMap = new Map<
    string,
    { name: string; category: string; unitsSold: number; revenue: number }
  >();
  for (const item of topItemsRaw) {
    const entry = topMap.get(item.productId) ?? {
      name: item.productName,
      category: item.categoryName ?? "Sin categoría",
      unitsSold: 0,
      revenue: 0,
    };
    entry.unitsSold += item.quantity;
    entry.revenue += Number.parseFloat(item.lineTotal);
    topMap.set(item.productId, entry);
  }
  const topSorted = Array.from(topMap.entries())
    .map(([id, v]) => ({ id, ...v, revenue: round2(v.revenue) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);
  const topLeaderRev = topSorted[0]?.revenue ?? 1;
  const topProducts: TopProductItem[] = topSorted.map((p) => ({
    ...p,
    sharePercent: topLeaderRev > 0 ? Math.round((p.revenue / topLeaderRev) * 100) : 0,
  }));

  // Líneas de las últimas 20 ventas
  const saleIds = recentSalesRaw.map((s) => s.id);
  const itemsBySale = new Map<
    string,
    { name: string; quantity: number; unitPrice: number; lineTotal: number }[]
  >();

  if (saleIds.length > 0) {
    const rawItems = await db
      .select({
        saleId: saleItems.saleId,
        productName: saleItems.productName,
        quantity: saleItems.quantity,
        unitPrice: saleItems.unitPrice,
        lineTotal: saleItems.lineTotal,
      })
      .from(saleItems)
      .where(inArray(saleItems.saleId, saleIds));

    for (const item of rawItems) {
      const list = itemsBySale.get(item.saleId) ?? [];
      list.push({
        name: item.productName,
        quantity: item.quantity,
        unitPrice: Number.parseFloat(item.unitPrice),
        lineTotal: Number.parseFloat(item.lineTotal),
      });
      itemsBySale.set(item.saleId, list);
    }
  }

  const totalRevenue = round2(
    seriesSalesRaw.reduce((acc, s) => acc + Number.parseFloat(s.total), 0)
  );
  const totalProfit = round2(
    seriesSalesRaw.reduce((acc, s) => acc + Number.parseFloat(s.totalProfit), 0)
  );
  const completedCount = seriesSalesRaw.length;
  const avgTicket = completedCount > 0 ? round2(totalRevenue / completedCount) : 0;
  const marginPct = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  const kpis: DashboardKpi[] = isOwner
    ? [
        {
          id: "revenue",
          label: "Ingresos (últimos 6 meses)",
          value: formatPEN(totalRevenue),
          deltaLabel: completedCount > 0 ? `${completedCount} ventas` : "Sin ventas aún",
          deltaTone: completedCount > 0 ? "positive" : "neutral",
          hint: "Suma real de ventas completadas",
          icon: "revenue",
        },
        {
          id: "profit",
          label: "Ganancia bruta acumulada",
          value: formatPEN(totalProfit),
          deltaLabel: totalRevenue > 0 ? `${marginPct.toFixed(1)}% margen` : "0.0% margen",
          deltaTone: totalProfit > 0 ? "positive" : "neutral",
          hint: "Ventas menos costo real congelado",
          icon: "profit",
        },
        {
          id: "sales",
          label: "Ventas totales",
          value: String(counts.totalSalesCount),
          deltaLabel: `${counts.activeUsers} cajeros activos`,
          deltaTone: "neutral",
          hint: "Tickets registrados en el sistema",
          icon: "sales",
        },
        {
          id: "products",
          label: "Catálogo activo",
          value: String(counts.activeProducts),
          deltaLabel: `${counts.activeCategories} categorías`,
          deltaTone: "neutral",
          hint: "Productos físicos y servicios rápidos",
          icon: "products",
        },
      ]
    : [
        {
          id: "cash",
          label: "Estado de caja chica",
          value: openRegister.length > 0 ? "Abierta" : "Cerrada",
          deltaLabel:
            openRegister.length > 0
              ? `Inicio ${formatPEN(openRegister[0].openingAmount)}`
              : "Pendiente apertura",
          deltaTone: openRegister.length > 0 ? "positive" : "neutral",
          hint: "Abre el turno en Caja Chica para cobrar",
          icon: "cash",
        },
        {
          id: "sales",
          label: "Ventas registradas",
          value: String(counts.totalSalesCount),
          deltaLabel: "Al contado",
          deltaTone: "neutral",
          hint: "Efectivo, Yape, Plin, Transferencia",
          icon: "sales",
        },
        {
          id: "ticket",
          label: "Ticket promedio",
          value: formatPEN(avgTicket),
          deltaLabel: `${completedCount} completadas`,
          deltaTone: "neutral",
          hint: "Promedio por atención en mostrador",
          icon: "ticket",
        },
        {
          id: "products",
          label: "Productos disponibles",
          value: String(counts.activeProducts),
          deltaLabel: `${counts.activeCategories} categorías`,
          deltaTone: "neutral",
          hint: "Incluye copias e impresiones",
          icon: "products",
        },
      ];

  const recentSales: RecentSaleRow[] = recentSalesRaw.map((sale) => {
    const lineItems = itemsBySale.get(sale.id) ?? [];
    const summary =
      lineItems.length > 0
        ? lineItems.map((i) => `${i.quantity}x ${i.name}`).join(", ")
        : "Venta de mostrador";

    return {
      id: sale.id,
      ticketCode: `T-${String(sale.ticketNumber).padStart(4, "0")}`,
      itemsSummary: summary,
      cashierName: sale.cashierName ?? "Cajero",
      paymentMethod: sale.paymentMethod,
      status: sale.status === "voided" ? "voided" : "completed",
      dateTimeLabel: formatLimaDateTime(sale.createdAt),
      total: Number.parseFloat(sale.total),
      cashReceived: sale.cashReceived ? Number.parseFloat(sale.cashReceived) : undefined,
      changeGiven: sale.changeGiven ? Number.parseFloat(sale.changeGiven) : undefined,
      items: lineItems,
    };
  });

  const recentActivity: ActivityItem[] = recentSales.slice(0, 6).map((sale) => ({
    id: sale.id,
    title: `${sale.ticketCode} · ${PAYMENT_SHORT_LABELS[sale.paymentMethod]}`,
    subtitle: `${sale.cashierName} · ${sale.itemsSummary}`,
    amount: sale.total,
    paymentMethod: sale.paymentMethod,
    timeLabel: sale.dateTimeLabel.split(",")[1]?.trim() ?? sale.dateTimeLabel,
  }));

  return {
    mode: "live",
    kpis,
    monthlySeries,
    weeklySeries,
    recentActivity,
    topProducts,
    recentSales,
  };
}

export function getDashboardDemoData(isOwner: boolean): DashboardDataPayload {
  const kpis: DashboardKpi[] = isOwner
    ? [
        {
          id: "revenue",
          label: "Ingresos del mes",
          value: formatPEN(12845.5),
          deltaLabel: "+18.4%",
          deltaTone: "positive",
          hint: "Vs. S/ 10,849.00 el mes anterior",
          icon: "revenue",
        },
        {
          id: "profit",
          label: "Ganancia neta estimada",
          value: formatPEN(4120.8),
          deltaLabel: "32.1% margen",
          deltaTone: "positive",
          hint: "Descontando costo de mercadería",
          icon: "profit",
        },
        {
          id: "sales",
          label: "Ventas atendidas",
          value: "1,184",
          deltaLabel: "+14.2%",
          deltaTone: "positive",
          hint: "Promedio de 42 ventas diarias",
          icon: "sales",
        },
        {
          id: "ticket",
          label: "Ticket promedio",
          value: formatPEN(10.85),
          deltaLabel: "-1.8%",
          deltaTone: "negative",
          hint: "Incluye copias rápidas de S/ 0.20",
          icon: "ticket",
        },
      ]
    : [
        {
          id: "cash",
          label: "Caja chica de hoy",
          value: formatPEN(348.5),
          deltaLabel: "Abierta · 08:00 a. m.",
          deltaTone: "positive",
          hint: "Inicio con S/ 100.00 en sencillo",
          icon: "cash",
        },
        {
          id: "sales",
          label: "Ventas de hoy",
          value: "38",
          deltaLabel: "+12.5%",
          deltaTone: "positive",
          hint: "24 en efectivo · 14 Yape/Plin",
          icon: "sales",
        },
        {
          id: "ticket",
          label: "Ticket promedio",
          value: formatPEN(10.85),
          deltaLabel: "+3.2%",
          deltaTone: "positive",
          hint: "Promedio por atención",
          icon: "ticket",
        },
        {
          id: "products",
          label: "Stock por reponer",
          value: "7",
          deltaLabel: "Revisar lista",
          deltaTone: "negative",
          hint: "Golosinas, hojas A4 y lapiceros",
          icon: "products",
        },
      ];

  const monthlySeries = [
    { label: "Jul", revenue: 7420, ...(isOwner ? { profit: 2290 } : {}) },
    { label: "Ago", revenue: 8860, ...(isOwner ? { profit: 2790 } : {}) },
    { label: "Set", revenue: 9540, ...(isOwner ? { profit: 3060 } : {}) },
    { label: "Oct", revenue: 10210, ...(isOwner ? { profit: 3280 } : {}) },
    { label: "Nov", revenue: 10849, ...(isOwner ? { profit: 3490 } : {}) },
    { label: "Dic", revenue: 12845.5, ...(isOwner ? { profit: 4120.8 } : {}) },
  ];

  const weeklySeries = [
    { label: "Lun", revenue: 392.4, ...(isOwner ? { profit: 128.5 } : {}) },
    { label: "Mar", revenue: 448.0, ...(isOwner ? { profit: 147.2 } : {}) },
    { label: "Mié", revenue: 415.5, ...(isOwner ? { profit: 135.8 } : {}) },
    { label: "Jue", revenue: 512.0, ...(isOwner ? { profit: 171.4 } : {}) },
    { label: "Vie", revenue: 628.8, ...(isOwner ? { profit: 204.6 } : {}) },
    { label: "Sáb", revenue: 584.3, ...(isOwner ? { profit: 192.0 } : {}) },
    { label: "Hoy", revenue: 348.5, ...(isOwner ? { profit: 118.2 } : {}) },
  ];

  const recentSales: RecentSaleRow[] = [
    {
      id: "demo-1042",
      ticketCode: "T-1042",
      itemsSummary: "12x Copia B/N A4, 1x Folder Manila",
      cashierName: "Lucía (Apoyo)",
      paymentMethod: "yape",
      status: "completed",
      dateTimeLabel: "28/12/2026, 12:42 p. m.",
      total: 3.4,
      items: [
        { name: "Copia B/N A4", quantity: 12, unitPrice: 0.2, lineTotal: 2.4 },
        { name: "Folder Manila A4", quantity: 1, unitPrice: 1.0, lineTotal: 1.0 },
      ],
    },
    {
      id: "demo-1041",
      ticketCode: "T-1041",
      itemsSummary: "2x Cuaderno Stanford A4, 3x Lapicero Pilot G2",
      cashierName: "Dueño JELAM",
      paymentMethod: "cash",
      status: "completed",
      dateTimeLabel: "28/12/2026, 12:28 p. m.",
      total: 35.0,
      cashReceived: 50.0,
      changeGiven: 15.0,
      items: [
        { name: "Cuaderno Stanford A4", quantity: 2, unitPrice: 10.0, lineTotal: 20.0 },
        { name: "Lapicero Pilot G2", quantity: 3, unitPrice: 5.0, lineTotal: 15.0 },
      ],
    },
    {
      id: "demo-1040",
      ticketCode: "T-1040",
      itemsSummary: "1x Carrito de juguete, 2x Chupetín Globopop",
      cashierName: "Camila (Apoyo)",
      paymentMethod: "plin",
      status: "completed",
      dateTimeLabel: "28/12/2026, 12:15 p. m.",
      total: 27.0,
      items: [
        { name: "Carrito de juguete metal", quantity: 1, unitPrice: 25.0, lineTotal: 25.0 },
        { name: "Chupetín Globopop", quantity: 2, unitPrice: 1.0, lineTotal: 2.0 },
      ],
    },
    {
      id: "demo-1039",
      ticketCode: "T-1039",
      itemsSummary: "1x Inca Kola 500ml, 2x Galleta Oreo",
      cashierName: "Lucía (Apoyo)",
      paymentMethod: "cash",
      status: "completed",
      dateTimeLabel: "28/12/2026, 11:54 a. m.",
      total: 6.5,
      cashReceived: 10.0,
      changeGiven: 3.5,
      items: [
        { name: "Inca Kola 500ml", quantity: 1, unitPrice: 3.5, lineTotal: 3.5 },
        { name: "Galleta Oreo 36g", quantity: 2, unitPrice: 1.5, lineTotal: 3.0 },
      ],
    },
    {
      id: "demo-1038",
      ticketCode: "T-1038",
      itemsSummary: "6x Copia Color A4, 1x Afiche Escolar",
      cashierName: "Camila (Apoyo)",
      paymentMethod: "mixed",
      status: "pending",
      dateTimeLabel: "28/12/2026, 11:40 a. m.",
      total: 5.5,
      items: [
        { name: "Copia Color A4", quantity: 6, unitPrice: 0.5, lineTotal: 3.0 },
        { name: "Afiche escolar laminado", quantity: 1, unitPrice: 2.5, lineTotal: 2.5 },
      ],
    },
    {
      id: "demo-1037",
      ticketCode: "T-1037",
      itemsSummary: "1x Caja de colores Faber-Castell x24",
      cashierName: "Dueño JELAM",
      paymentMethod: "transfer",
      status: "completed",
      dateTimeLabel: "28/12/2026, 11:22 a. m.",
      total: 24.0,
      items: [
        {
          name: "Colores Faber-Castell x24",
          quantity: 1,
          unitPrice: 24.0,
          lineTotal: 24.0,
        },
      ],
    },
    {
      id: "demo-1036",
      ticketCode: "T-1036",
      itemsSummary: "10x Impresión B/N A4",
      cashierName: "Lucía (Apoyo)",
      paymentMethod: "cash",
      status: "voided",
      dateTimeLabel: "28/12/2026, 10:55 a. m.",
      total: 3.0,
      items: [{ name: "Impresión B/N A4", quantity: 10, unitPrice: 0.3, lineTotal: 3.0 }],
    },
    {
      id: "demo-1035",
      ticketCode: "T-1035",
      itemsSummary: "2x Agua San Luis 625ml, 1x Sublime Clásico",
      cashierName: "Camila (Apoyo)",
      paymentMethod: "yape",
      status: "completed",
      dateTimeLabel: "28/12/2026, 10:34 a. m.",
      total: 6.5,
      items: [
        { name: "Agua San Luis 625ml", quantity: 2, unitPrice: 2.0, lineTotal: 4.0 },
        { name: "Chocolate Sublime Clásico", quantity: 1, unitPrice: 2.5, lineTotal: 2.5 },
      ],
    },
    {
      id: "demo-1034",
      ticketCode: "T-1034",
      itemsSummary: "1x Pelota de fútbol infantil",
      cashierName: "Dueño JELAM",
      paymentMethod: "card",
      status: "completed",
      dateTimeLabel: "28/12/2026, 10:12 a. m.",
      total: 38.0,
      items: [{ name: "Pelota de fútbol infantil", quantity: 1, unitPrice: 38.0, lineTotal: 38.0 }],
    },
    {
      id: "demo-1033",
      ticketCode: "T-1033",
      itemsSummary: "5x Cartulina escolar, 2x Silicona líquida",
      cashierName: "Lucía (Apoyo)",
      paymentMethod: "cash",
      status: "completed",
      dateTimeLabel: "28/12/2026, 09:47 a. m.",
      total: 14.5,
      cashReceived: 20.0,
      changeGiven: 5.5,
      items: [
        { name: "Cartulina escolar", quantity: 5, unitPrice: 1.5, lineTotal: 7.5 },
        { name: "Silicona líquida 100ml", quantity: 2, unitPrice: 3.5, lineTotal: 7.0 },
      ],
    },
  ];

  const recentActivity: ActivityItem[] = recentSales.slice(0, 6).map((sale) => ({
    id: sale.id,
    title: `${sale.ticketCode} · ${PAYMENT_SHORT_LABELS[sale.paymentMethod]}`,
    subtitle: `${sale.cashierName} · ${sale.itemsSummary}`,
    amount: sale.total,
    paymentMethod: sale.paymentMethod,
    timeLabel: sale.dateTimeLabel.split(",")[1]?.trim() ?? sale.dateTimeLabel,
  }));

  const topProducts: TopProductItem[] = [
    {
      id: "tp-1",
      name: "Copia B/N A4",
      category: "Copias e Impresiones",
      unitsSold: 1420,
      revenue: 284.0,
      sharePercent: 100,
    },
    {
      id: "tp-2",
      name: "Cuaderno Stanford A4",
      category: "Útiles Escolares",
      unitsSold: 148,
      revenue: 1480.0,
      sharePercent: 78,
    },
    {
      id: "tp-3",
      name: "Inca Kola 500ml",
      category: "Bebidas",
      unitsSold: 236,
      revenue: 826.0,
      sharePercent: 64,
    },
    {
      id: "tp-4",
      name: "Impresión B/N A4",
      category: "Copias e Impresiones",
      unitsSold: 690,
      revenue: 207.0,
      sharePercent: 52,
    },
    {
      id: "tp-5",
      name: "Lapicero Pilot G2",
      category: "Útiles Escolares",
      unitsSold: 92,
      revenue: 460.0,
      sharePercent: 41,
    },
  ];

  return {
    mode: "demo",
    kpis,
    monthlySeries,
    weeklySeries,
    recentActivity,
    topProducts,
    recentSales,
  };
}
