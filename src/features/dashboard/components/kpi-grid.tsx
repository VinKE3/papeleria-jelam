import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Minus,
  Package,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import { Card, CardContent } from "@/components/ui/card";
import type { DashboardKpi } from "../types/dashboard.types";

const KPI_ICONS: Record<DashboardKpi["icon"], React.ComponentType<{ className?: string }>> = {
  revenue: Banknote,
  profit: TrendingUp,
  sales: ShoppingBag,
  ticket: Receipt,
  products: Package,
  cash: Wallet,
};

export function KpiGrid({ kpis }: { kpis: DashboardKpi[] }) {
  return (
    <section
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      aria-label="Indicadores clave"
    >
      {kpis.map((kpi) => {
        const Icon = KPI_ICONS[kpi.icon];
        return (
          <Card
            key={kpi.id}
            className="gap-0 border-border bg-card py-0 shadow-none transition-colors hover:border-foreground/15"
          >
            <CardContent className="flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {kpi.label}
                </span>
                <div className="flex size-7 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground">
                  <Icon className="size-3.5" />
                </div>
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {kpi.value}
                </span>

                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums",
                    kpi.deltaTone === "positive" && "bg-success/12 text-success",
                    kpi.deltaTone === "negative" && "bg-destructive/12 text-destructive",
                    kpi.deltaTone === "neutral" && "bg-muted text-muted-foreground"
                  )}
                >
                  {kpi.deltaTone === "positive" && <ArrowUpRight className="size-3" />}
                  {kpi.deltaTone === "negative" && <ArrowDownRight className="size-3" />}
                  {kpi.deltaTone === "neutral" && <Minus className="size-3" />}
                  {kpi.deltaLabel}
                </span>
              </div>

              <p className="text-xs text-muted-foreground">{kpi.hint}</p>
            </CardContent>
          </Card>
        );
      })}
    </section>
  );
}
