"use client";

import { useState } from "react";
import { cn } from "cn";
import { Banknote, CreditCard, Flame, Layers, Smartphone } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatPEN } from "@/lib/format";
import type {
  ActivityItem,
  PaymentMethodKey,
  TopProductItem,
} from "../types/dashboard.types";

type PanelTab = "activity" | "top";

function PaymentIcon({ method }: { method: PaymentMethodKey }) {
  switch (method) {
    case "yape":
    case "plin":
      return <Smartphone className="size-3.5" />;
    case "card":
      return <CreditCard className="size-3.5" />;
    case "mixed":
      return <Layers className="size-3.5" />;
    default:
      return <Banknote className="size-3.5" />;
  }
}

export function ActivityPanel({
  recentActivity,
  topProducts,
}: {
  recentActivity: ActivityItem[];
  topProducts: TopProductItem[];
}) {
  const [tab, setTab] = useState<PanelTab>("activity");

  return (
    <Card className="flex flex-col border-border bg-card shadow-none">
      <CardHeader className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base font-semibold tracking-tight">
              {tab === "activity" ? "Actividad reciente" : "Más vendidos"}
            </CardTitle>
            <CardDescription>
              {tab === "activity"
                ? "Últimos movimientos registrados en caja"
                : "Top productos y servicios por rotación"}
            </CardDescription>
          </div>
        </div>

        <div className="grid grid-cols-2 rounded-lg border border-border bg-muted/50 p-0.5">
          <button
            type="button"
            onClick={() => setTab("activity")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              tab === "activity"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Actividad
          </button>
          <button
            type="button"
            onClick={() => setTab("top")}
            className={cn(
              "inline-flex items-center justify-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              tab === "top"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Flame className="size-3" />
            Top 5
          </button>
        </div>
      </CardHeader>

      <CardContent className="flex-1">
        {tab === "activity" ? (
          recentActivity.length === 0 ? (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 text-center">
              <p className="text-sm font-medium text-foreground">Sin movimientos aún</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Aquí aparecerán tus ventas apenas se active el Punto de Venta (M4).
              </p>
            </div>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {recentActivity.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground">
                      <PaymentIcon method={item.paymentMethod} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {item.title}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-xs font-semibold text-foreground tabular-nums">
                      {formatPEN(item.amount)}
                    </p>
                    <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                      {item.timeLabel}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )
        ) : topProducts.length === 0 ? (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 text-center">
            <p className="text-sm font-medium text-foreground">Sin ranking disponible</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Cambia a Vista demo arriba para explorar cómo se verá el ranking real.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3.5">
            {topProducts.map((product, index) => (
              <li key={product.id} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex min-w-0 items-baseline gap-2">
                    <span className="font-mono text-[11px] font-medium text-muted-foreground">
                      0{index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {product.name}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {product.category} ·{" "}
                        <span className="font-mono tabular-nums">
                          {product.unitsSold} und.
                        </span>
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-foreground tabular-nums">
                    {formatPEN(product.revenue)}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${Math.max(8, Math.min(100, product.sharePercent))}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
