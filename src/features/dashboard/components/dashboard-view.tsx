"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "cn";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Clock,
  Database,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ROLE_LABELS } from "@/lib/format";
import type { UserRole } from "@/lib/security/crypto";
import type {
  DashboardDataPayload,
  DashboardSummaryCounts,
} from "../types/dashboard.types";
import { ActivityPanel } from "./activity-panel";
import { KpiGrid } from "./kpi-grid";
import { RecentSalesTable } from "./recent-sales-table";
import { RevenueChart } from "./revenue-chart";

type DashboardViewProps = {
  fullName: string;
  role: UserRole;
  isOwner: boolean;
  nowLima: string;
  counts: DashboardSummaryCounts;
  liveData: DashboardDataPayload;
  demoData: DashboardDataPayload;
};

const ROADMAP_MODULES = [
  { step: 1, title: "Base de Datos, Acceso y Equipo", status: "done" as const },
  { step: 2, title: "Catálogo y Escáner de Barras", status: "next" as const },
  { step: 3, title: "Caja Chica y Arqueo Diario", status: "pending" as const },
  { step: 4, title: "Punto de Venta (POS) + Ticket", status: "pending" as const },
  { step: 5, title: "Compras y Kardex", status: "pending" as const },
  { step: 6, title: "Reportes de Ganancias", status: "pending" as const },
];

export function DashboardView({
  fullName,
  role,
  isOwner,
  nowLima,
  counts,
  liveData,
  demoData,
}: DashboardViewProps) {
  const [dataMode, setDataMode] = useState<"live" | "demo">(
    counts.totalSalesCount > 0 ? "live" : "demo"
  );

  const activeData = dataMode === "demo" ? demoData : liveData;

  return (
    <div className="flex flex-col gap-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Hola, {fullName}
            </h1>
            <Badge variant={isOwner ? "default" : "secondary"}>
              {ROLE_LABELS[role]}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Resumen operativo de Papelería JELAM ·{" "}
            <span className="font-mono text-xs">{nowLima}</span>
          </p>
        </div>

        {/* Toggle Vista demo / Datos reales */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
            <button
              type="button"
              onClick={() => setDataMode("demo")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                dataMode === "demo"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Sparkles className="size-3.5 text-primary" />
              Vista demo
            </button>
            <button
              type="button"
              onClick={() => setDataMode("live")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                dataMode === "live"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Database className="size-3.5" />
              Datos reales
            </button>
          </div>

          {isOwner && (
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/usuarios" />}
              size="sm"
            >
              Gestionar equipo
              <ArrowRight className="size-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Aviso discreto cuando se muestra la vista demo */}
      {dataMode === "demo" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3.5 py-2 text-xs text-foreground">
          <div className="flex items-center gap-2">
            <Sparkles className="size-3.5 shrink-0 text-primary" />
            <span>
              Mostrando <strong>datos de ejemplo</strong> de Papelería JELAM para
              previsualizar gráficos, KPIs y tabla. Tienes{" "}
              <span className="font-mono font-medium">{counts.activeProducts}</span>{" "}
              servicios y{" "}
              <span className="font-mono font-medium">{counts.activeCategories}</span>{" "}
              categorías reales en Supabase.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDataMode("live")}
            className="font-medium text-primary hover:underline"
          >
            Ver datos reales
          </button>
        </div>
      )}

      {/* Fila de 4 KPIs */}
      <KpiGrid kpis={activeData.kpis} />

      {/* Grid 2/3 Gráfico + 1/3 Actividad / Top productos */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <RevenueChart
          monthlySeries={activeData.monthlySeries}
          weeklySeries={activeData.weeklySeries}
          isOwner={isOwner}
        />
        <ActivityPanel
          recentActivity={activeData.recentActivity}
          topProducts={activeData.topProducts}
        />
      </section>

      {/* Tabla interactiva inferior */}
      <RecentSalesTable rows={activeData.recentSales} />

      {/* Hoja de ruta compacta */}
      <Card className="border-border bg-card shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">
            Hoja de ruta de implementación
          </CardTitle>
          <CardDescription className="text-xs">
            Progreso real del sistema en Supabase módulo por módulo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ROADMAP_MODULES.map((mod) => (
              <div
                key={mod.step}
                className="flex items-center gap-2.5 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs"
              >
                {mod.status === "done" ? (
                  <CheckCircle2 className="size-4 shrink-0 text-success" />
                ) : mod.status === "next" ? (
                  <Clock className="size-4 shrink-0 text-warning" />
                ) : (
                  <Circle className="size-4 shrink-0 text-muted-foreground/40" />
                )}
                <span className="font-mono text-[10px] text-muted-foreground">
                  M{mod.step}
                </span>
                <span className="truncate font-medium text-foreground">{mod.title}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
