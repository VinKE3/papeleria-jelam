export type PaymentMethodKey = "cash" | "yape" | "plin" | "transfer" | "card" | "mixed";

export type SaleRowStatus = "completed" | "pending" | "voided";

export type DashboardKpi = {
  id: string;
  label: string;
  value: string;
  deltaLabel: string;
  deltaTone: "positive" | "negative" | "neutral";
  hint: string;
  icon: "revenue" | "profit" | "sales" | "ticket" | "products" | "cash";
};

export type RevenuePoint = {
  label: string;
  revenue: number;
  profit?: number;
};

export type ActivityItem = {
  id: string;
  title: string;
  subtitle: string;
  amount: number;
  paymentMethod: PaymentMethodKey;
  timeLabel: string;
};

export type TopProductItem = {
  id: string;
  name: string;
  category: string;
  unitsSold: number;
  revenue: number;
  sharePercent: number;
};

export type SaleLinePreview = {
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type RecentSaleRow = {
  id: string;
  ticketCode: string;
  itemsSummary: string;
  cashierName: string;
  paymentMethod: PaymentMethodKey;
  status: SaleRowStatus;
  dateTimeLabel: string;
  total: number;
  cashReceived?: number;
  changeGiven?: number;
  items: SaleLinePreview[];
};

export type DashboardSummaryCounts = {
  activeUsers: number;
  activeCategories: number;
  activeProducts: number;
  totalSalesCount: number;
};

export type DashboardDataPayload = {
  mode: "live" | "demo";
  kpis: DashboardKpi[];
  monthlySeries: RevenuePoint[];
  weeklySeries: RevenuePoint[];
  recentActivity: ActivityItem[];
  topProducts: TopProductItem[];
  recentSales: RecentSaleRow[];
};
