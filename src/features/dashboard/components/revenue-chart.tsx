"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "cn";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatPEN } from "@/lib/format";
import type { RevenuePoint } from "../types/dashboard.types";

type RangeKey = "6m" | "7d";

type TooltipPayloadItem = {
  dataKey?: string;
  value?: number;
  color?: string;
  name?: string;
};

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1.5 font-mono font-medium text-foreground">{label}</p>
      <div className="flex flex-col gap-1">
        {payload.map((entry) => (
          <div
            key={String(entry.dataKey)}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {formatPEN(entry.value ?? 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RevenueChart({
  monthlySeries,
  weeklySeries,
  isOwner,
}: {
  monthlySeries: RevenuePoint[];
  weeklySeries: RevenuePoint[];
  isOwner: boolean;
}) {
  const [range, setRange] = useState<RangeKey>("6m");
  const data = range === "6m" ? monthlySeries : weeklySeries;

  return (
    <Card className="border-border bg-card shadow-none lg:col-span-2">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-base font-semibold tracking-tight">
            {isOwner ? "Ingresos y ganancia estimada" : "Ritmo de ventas"}
          </CardTitle>
          <CardDescription>
            {range === "6m"
              ? "Evolución de los últimos 6 meses en soles (S/)"
              : "Movimiento diario de los últimos 7 días en soles (S/)"}
          </CardDescription>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
          <button
            type="button"
            onClick={() => setRange("7d")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              range === "7d"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            7 días
          </button>
          <button
            type="button"
            onClick={() => setRange("6m")}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              range === "6m"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            6 meses
          </button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-primary" />
            Ingresos (S/)
          </span>
          {isOwner && (
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-success" />
              Ganancia neta estimada (S/)
            </span>
          )}
        </div>

        <div className="h-[280px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="jelamRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                </linearGradient>
                {isOwner && (
                  <linearGradient id="jelamProfitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--success)" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="var(--success)" stopOpacity={0} />
                  </linearGradient>
                )}
              </defs>

              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tickMargin={10}
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                tickFormatter={(val: number) =>
                  val >= 1000 ? `${(val / 1000).toFixed(1)}k` : `${val}`
                }
              />
              <Tooltip
                content={<CustomTooltip />}
                cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
              />

              <Area
                type="monotone"
                dataKey="revenue"
                name="Ingresos"
                stroke="var(--primary)"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#jelamRevenueGrad)"
                activeDot={{ r: 4, strokeWidth: 0, fill: "var(--primary)" }}
              />

              {isOwner && (
                <Area
                  type="monotone"
                  dataKey="profit"
                  name="Ganancia"
                  stroke="var(--success)"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#jelamProfitGrad)"
                  activeDot={{ r: 4, strokeWidth: 0, fill: "var(--success)" }}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
