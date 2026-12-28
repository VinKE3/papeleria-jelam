export type ReportRangeKey = "7d" | "30d" | "month" | "90d" | "all";

export type ReportKpis = {
  totalRevenue: number;
  totalCost: number;
  grossProfit: number;
  grossMarginPct: number;
  operatingExpenses: number;
  wasteLossValue: number;
  netProfit: number;
  purchasesTotal: number;
  salesCount: number;
  avgTicket: number;
};

export type DailyTrendPoint = {
  dateKey: string;
  label: string;
  revenue: number;
  grossProfit: number;
  salesCount: number;
};

export type PaymentBreakdownRow = {
  method: "cash" | "yape" | "plin" | "transfer" | "card";
  label: string;
  amount: number;
  sharePct: number;
};

export type CategoryPerformanceRow = {
  categoryName: string;
  unitsSold: number;
  revenue: number;
  cost: number;
  profit: number;
  marginPct: number;
};

export type ProductRankingRow = {
  productId: string;
  name: string;
  sku: string;
  categoryName: string;
  unitsSold: number;
  revenue: number;
  cost: number;
  profit: number;
  marginPct: number;
};

export type StagnantProductRow = {
  productId: string;
  name: string;
  sku: string;
  categoryName: string;
  stock: number;
  costPrice: number;
  tiedCapital: number;
  lastSaleAt: string | null;
};

export type BusinessReportData = {
  range: ReportRangeKey;
  rangeLabel: string;
  generatedAtLima: string;
  kpis: ReportKpis;
  dailyTrend: DailyTrendPoint[];
  paymentBreakdown: PaymentBreakdownRow[];
  categoryPerformance: CategoryPerformanceRow[];
  topByUnits: ProductRankingRow[];
  topByProfit: ProductRankingRow[];
  stagnantProducts: StagnantProductRow[];
};
