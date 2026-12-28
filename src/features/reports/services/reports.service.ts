import { and, desc, eq, gt, gte, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  cashMovements,
  categories,
  products,
  purchases,
  saleItems,
  salePayments,
  sales,
  stockMovements,
} from "@/db/schema";
import { formatLimaDateTime } from "@/lib/format";
import type {
  BusinessReportData,
  CategoryPerformanceRow,
  DailyTrendPoint,
  PaymentBreakdownRow,
  ProductRankingRow,
  ReportRangeKey,
  StagnantProductRow,
} from "../types/reports.types";

const RANGE_LABELS: Record<ReportRangeKey, string> = {
  "7d": "Últimos 7 días",
  "30d": "Últimos 30 días",
  month: "Este mes",
  "90d": "Últimos 90 días",
  all: "Todo el historial",
};

const PAYMENT_LABELS: Record<PaymentBreakdownRow["method"], string> = {
  cash: "Efectivo",
  yape: "Yape",
  plin: "Plin",
  transfer: "Transferencia",
  card: "Tarjeta",
};

const limaDateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Lima",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const limaShortDateFormatter = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  day: "2-digit",
  month: "short",
});

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function getLimaDateKey(date: Date): string {
  return limaDateKeyFormatter.format(date);
}

/**
 * Calcula la fecha inicial en UTC equivalente a 00:00:00 hora America/Lima (UTC-5 fijo)
 */
function getRangeStartDate(range: ReportRangeKey): Date | null {
  if (range === "all") return null;

  const todayKey = getLimaDateKey(new Date());
  const [year, month, day] = todayKey.split("-").map((v) => Number.parseInt(v, 10));
  const limaMidnightUtc = new Date(Date.UTC(year, month - 1, day, 5, 0, 0));

  switch (range) {
    case "7d":
      return new Date(limaMidnightUtc.getTime() - 6 * 24 * 60 * 60 * 1000);
    case "30d":
      return new Date(limaMidnightUtc.getTime() - 29 * 24 * 60 * 60 * 1000);
    case "90d":
      return new Date(limaMidnightUtc.getTime() - 89 * 24 * 60 * 60 * 1000);
    case "month":
      return new Date(Date.UTC(year, month - 1, 1, 5, 0, 0));
    default:
      return null;
  }
}

export function normalizeReportRange(raw?: string): ReportRangeKey {
  if (raw === "7d" || raw === "30d" || raw === "month" || raw === "90d" || raw === "all") {
    return raw;
  }
  return "30d";
}

export async function getBusinessReport(
  rangeInput: ReportRangeKey = "30d"
): Promise<BusinessReportData> {
  const range = normalizeReportRange(rangeInput);
  const startDate = getRangeStartDate(range);
  const stagnantCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const saleConditions = [eq(sales.status, "completed"), isNull(sales.deletedAt)];
  if (startDate) {
    saleConditions.push(gte(sales.createdAt, startDate));
  }

  const expenseConditions = [
    eq(cashMovements.type, "expense"),
    inArray(cashMovements.category, ["operating_expense", "other"]),
    isNull(cashMovements.deletedAt),
  ];
  if (startDate) {
    expenseConditions.push(gte(cashMovements.createdAt, startDate));
  }

  const purchaseConditions = [isNull(purchases.deletedAt)];
  if (startDate) {
    purchaseConditions.push(gte(purchases.purchasedAt, startDate));
  }

  const wasteConditions = [eq(stockMovements.type, "waste")];
  if (startDate) {
    wasteConditions.push(gte(stockMovements.createdAt, startDate));
  }

  const [
    salesRows,
    saleItemRows,
    paymentRows,
    expenseRows,
    purchaseRows,
    wasteRows,
    stockedProducts,
    recentSoldProducts,
  ] = await Promise.all([
    db
      .select({
        id: sales.id,
        total: sales.total,
        totalCost: sales.totalCost,
        totalProfit: sales.totalProfit,
        createdAt: sales.createdAt,
      })
      .from(sales)
      .where(and(...saleConditions))
      .orderBy(sales.createdAt),
    db
      .select({
        productId: saleItems.productId,
        productName: saleItems.productName,
        quantity: saleItems.quantity,
        unitCost: saleItems.unitCost,
        lineTotal: saleItems.lineTotal,
        lineProfit: saleItems.lineProfit,
        sku: products.sku,
        categoryName: categories.name,
      })
      .from(saleItems)
      .innerJoin(sales, eq(saleItems.saleId, sales.id))
      .leftJoin(products, eq(saleItems.productId, products.id))
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(...saleConditions)),
    db
      .select({
        method: salePayments.method,
        amount: salePayments.amount,
      })
      .from(salePayments)
      .innerJoin(sales, eq(salePayments.saleId, sales.id))
      .where(and(...saleConditions)),
    db
      .select({ amount: cashMovements.amount })
      .from(cashMovements)
      .where(and(...expenseConditions)),
    db
      .select({ totalAmount: purchases.totalAmount })
      .from(purchases)
      .where(and(...purchaseConditions)),
    db
      .select({
        quantityDelta: stockMovements.quantityDelta,
        unitCost: stockMovements.unitCost,
      })
      .from(stockMovements)
      .where(and(...wasteConditions)),
    db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        categoryName: categories.name,
        stock: products.stock,
        costPrice: products.costPrice,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(
        and(
          eq(products.type, "product"),
          eq(products.isActive, true),
          isNull(products.deletedAt),
          gt(products.stock, 0)
        )
      ),
    db
      .select({
        productId: saleItems.productId,
        createdAt: sales.createdAt,
      })
      .from(saleItems)
      .innerJoin(sales, eq(saleItems.saleId, sales.id))
      .where(and(eq(sales.status, "completed"), isNull(sales.deletedAt)))
      .orderBy(desc(sales.createdAt)),
  ]);

  // 1. KPIs globales
  let totalRevenue = 0;
  let totalCost = 0;
  let grossProfit = 0;
  const dailyMap = new Map<string, { label: string; revenue: number; grossProfit: number; salesCount: number }>();

  for (const sale of salesRows) {
    const rev = Number.parseFloat(sale.total);
    const cost = Number.parseFloat(sale.totalCost);
    const profit = Number.parseFloat(sale.totalProfit);
    totalRevenue += rev;
    totalCost += cost;
    grossProfit += profit;

    const dateKey = getLimaDateKey(sale.createdAt);
    const existing = dailyMap.get(dateKey) ?? {
      label: limaShortDateFormatter.format(sale.createdAt),
      revenue: 0,
      grossProfit: 0,
      salesCount: 0,
    };
    existing.revenue += rev;
    existing.grossProfit += profit;
    existing.salesCount += 1;
    dailyMap.set(dateKey, existing);
  }

  // Rellenar días faltantes para rangos cortos (7d, 30d)
  if (range === "7d" || range === "30d") {
    const days = range === "7d" ? 7 : 30;
    const todayKey = getLimaDateKey(new Date());
    const [y, m, d] = todayKey.split("-").map((v) => Number.parseInt(v, 10));
    for (let i = days - 1; i >= 0; i -= 1) {
      const ref = new Date(Date.UTC(y, m - 1, d - i, 12, 0, 0));
      const key = getLimaDateKey(ref);
      if (!dailyMap.has(key)) {
        dailyMap.set(key, {
          label: limaShortDateFormatter.format(ref),
          revenue: 0,
          grossProfit: 0,
          salesCount: 0,
        });
      }
    }
  }

  const dailyTrend: DailyTrendPoint[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, value]) => ({
      dateKey,
      label: value.label,
      revenue: round2(value.revenue),
      grossProfit: round2(value.grossProfit),
      salesCount: value.salesCount,
    }));

  const operatingExpenses = round2(
    expenseRows.reduce((acc, row) => acc + Number.parseFloat(row.amount), 0)
  );
  const purchasesTotal = round2(
    purchaseRows.reduce((acc, row) => acc + Number.parseFloat(row.totalAmount), 0)
  );
  const wasteLossValue = round2(
    wasteRows.reduce((acc, row) => {
      const unitCost = row.unitCost ? Number.parseFloat(row.unitCost) : 0;
      return acc + Math.abs(row.quantityDelta) * unitCost;
    }, 0)
  );

  const roundedRevenue = round2(totalRevenue);
  const roundedCost = round2(totalCost);
  const roundedGrossProfit = round2(grossProfit);
  const netProfit = round2(roundedGrossProfit - operatingExpenses - wasteLossValue);
  const salesCount = salesRows.length;
  const avgTicket = salesCount > 0 ? round2(roundedRevenue / salesCount) : 0;
  const grossMarginPct =
    roundedRevenue > 0 ? round2((roundedGrossProfit / roundedRevenue) * 100) : 0;

  // 2. Desglose por medio de pago
  const paymentTotals: Record<PaymentBreakdownRow["method"], number> = {
    cash: 0,
    yape: 0,
    plin: 0,
    transfer: 0,
    card: 0,
  };
  let paymentSum = 0;

  for (const row of paymentRows) {
    if (row.method === "mixed") continue;
    const amt = Number.parseFloat(row.amount);
    paymentTotals[row.method] += amt;
    paymentSum += amt;
  }

  const paymentBreakdown: PaymentBreakdownRow[] = (
    ["cash", "yape", "plin", "transfer", "card"] as const
  ).map((method) => {
    const amount = round2(paymentTotals[method]);
    return {
      method,
      label: PAYMENT_LABELS[method],
      amount,
      sharePct: paymentSum > 0 ? round2((amount / paymentSum) * 100) : 0,
    };
  });

  // 3. Rendimiento por categoría y ranking de productos
  const catMap = new Map<
    string,
    { unitsSold: number; revenue: number; cost: number; profit: number }
  >();
  const prodMap = new Map<
    string,
    {
      productId: string;
      name: string;
      sku: string;
      categoryName: string;
      unitsSold: number;
      revenue: number;
      cost: number;
      profit: number;
    }
  >();

  for (const item of saleItemRows) {
    const categoryName = item.categoryName ?? "Sin categoría";
    const rev = Number.parseFloat(item.lineTotal);
    const profit = Number.parseFloat(item.lineProfit);
    const cost = Number.parseFloat(item.unitCost) * item.quantity;

    const catEntry = catMap.get(categoryName) ?? {
      unitsSold: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
    };
    catEntry.unitsSold += item.quantity;
    catEntry.revenue += rev;
    catEntry.cost += cost;
    catEntry.profit += profit;
    catMap.set(categoryName, catEntry);

    const prodEntry = prodMap.get(item.productId) ?? {
      productId: item.productId,
      name: item.productName,
      sku: item.sku ?? "—",
      categoryName,
      unitsSold: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
    };
    prodEntry.unitsSold += item.quantity;
    prodEntry.revenue += rev;
    prodEntry.cost += cost;
    prodEntry.profit += profit;
    prodMap.set(item.productId, prodEntry);
  }

  const categoryPerformance: CategoryPerformanceRow[] = Array.from(catMap.entries())
    .map(([categoryName, v]) => {
      const revenue = round2(v.revenue);
      const cost = round2(v.cost);
      const profit = round2(v.profit);
      return {
        categoryName,
        unitsSold: v.unitsSold,
        revenue,
        cost,
        profit,
        marginPct: revenue > 0 ? round2((profit / revenue) * 100) : 0,
      };
    })
    .sort((a, b) => b.profit - a.profit);

  const allRankings: ProductRankingRow[] = Array.from(prodMap.values()).map((v) => {
    const revenue = round2(v.revenue);
    const cost = round2(v.cost);
    const profit = round2(v.profit);
    return {
      productId: v.productId,
      name: v.name,
      sku: v.sku,
      categoryName: v.categoryName,
      unitsSold: v.unitsSold,
      revenue,
      cost,
      profit,
      marginPct: revenue > 0 ? round2((profit / revenue) * 100) : 0,
    };
  });

  const topByUnits = [...allRankings]
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, 100);

  const topByProfit = [...allRankings]
    .sort((a, b) => b.profit - a.profit)
    .slice(0, 100);

  // 4. Productos sin rotación (stock > 0 sin ventas en últimos 30 días)
  const lastSaleMap = new Map<string, Date>();
  for (const row of recentSoldProducts) {
    if (!lastSaleMap.has(row.productId)) {
      lastSaleMap.set(row.productId, row.createdAt);
    }
  }

  const stagnantProducts: StagnantProductRow[] = stockedProducts
    .filter((p) => {
      const lastSale = lastSaleMap.get(p.id);
      return !lastSale || lastSale < stagnantCutoff;
    })
    .map((p) => {
      const costPrice = round2(Number.parseFloat(p.costPrice));
      const lastSale = lastSaleMap.get(p.id);
      return {
        productId: p.id,
        name: p.name,
        sku: p.sku,
        categoryName: p.categoryName ?? "Sin categoría",
        stock: p.stock,
        costPrice,
        tiedCapital: round2(p.stock * costPrice),
        lastSaleAt: lastSale ? formatLimaDateTime(lastSale) : null,
      };
    })
    .sort((a, b) => b.tiedCapital - a.tiedCapital)
    .slice(0, 200);

  return {
    range,
    rangeLabel: RANGE_LABELS[range],
    generatedAtLima: formatLimaDateTime(new Date()),
    kpis: {
      totalRevenue: roundedRevenue,
      totalCost: roundedCost,
      grossProfit: roundedGrossProfit,
      grossMarginPct,
      operatingExpenses,
      wasteLossValue,
      netProfit,
      purchasesTotal,
      salesCount,
      avgTicket,
    },
    dailyTrend,
    paymentBreakdown,
    categoryPerformance,
    topByUnits,
    topByProfit,
    stagnantProducts,
  };
}
