"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "cn";
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Download,
  Flame,
  PackageX,
  TrendingUp,
  Wallet,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TablePagination } from "@/components/shared/table-pagination";
import { usePagination } from "@/hooks/use-pagination";
import { formatPEN } from "@/lib/format";
import type { BusinessReportData, ReportRangeKey } from "../types/reports.types";
import { ReportTrendChart } from "./report-trend-chart";

type RankingTab = "profit" | "units" | "stagnant";

const RANGE_OPTIONS: { value: ReportRangeKey; label: string }[] = [
  { value: "7d", label: "7 días" },
  { value: "30d", label: "30 días" },
  { value: "month", label: "Este mes" },
  { value: "90d", label: "90 días" },
  { value: "all", label: "Todo" },
];

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function ReportsDashboard({ report }: { report: BusinessReportData }) {
  const router = useRouter();
  const [rankingTab, setRankingTab] = useState<RankingTab>("profit");

  const categoriesPagination = usePagination(report.categoryPerformance, 10);
  const activeRankings =
    rankingTab === "profit" ? report.topByProfit : report.topByUnits;
  const rankingsPagination = usePagination(activeRankings, 10);
  const stagnantPagination = usePagination(report.stagnantProducts, 10);

  const handleRangeChange = (range: ReportRangeKey) => {
    router.push(`/dashboard/reportes?range=${range}`);
  };

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push("REPORTE FINANCIERO - PAPELERIA JELAM");
    lines.push(`Periodo,${escapeCsvCell(report.rangeLabel)}`);
    lines.push(`Generado (Lima),${escapeCsvCell(report.generatedAtLima)}`);
    lines.push("");
    lines.push("RESUMEN GENERAL,MONTO (S/)");
    lines.push(`Ingresos totales,${report.kpis.totalRevenue.toFixed(2)}`);
    lines.push(`Costo mercaderia vendida,${report.kpis.totalCost.toFixed(2)}`);
    lines.push(`Ganancia bruta,${report.kpis.grossProfit.toFixed(2)}`);
    lines.push(`Margen bruto (%),${report.kpis.grossMarginPct.toFixed(2)}`);
    lines.push(`Egresos operativos,${report.kpis.operatingExpenses.toFixed(2)}`);
    lines.push(`Mermas estimadas,${report.kpis.wasteLossValue.toFixed(2)}`);
    lines.push(`Ganancia neta estimada,${report.kpis.netProfit.toFixed(2)}`);
    lines.push(`Compras / reposicion del periodo,${report.kpis.purchasesTotal.toFixed(2)}`);
    lines.push(`Total ventas (tickets),${report.kpis.salesCount}`);
    lines.push(`Ticket promedio,${report.kpis.avgTicket.toFixed(2)}`);
    lines.push("");
    lines.push("RENTABILIDAD POR CATEGORIA");
    lines.push("Categoria,Unidades,Ingresos (S/),Costo (S/),Ganancia (S/),Margen (%)");
    for (const c of report.categoryPerformance) {
      lines.push(
        [
          escapeCsvCell(c.categoryName),
          c.unitsSold,
          c.revenue.toFixed(2),
          c.cost.toFixed(2),
          c.profit.toFixed(2),
          c.marginPct.toFixed(1),
        ].join(",")
      );
    }
    lines.push("");
    lines.push("TOP PRODUCTOS MAS RENTABLES");
    lines.push("Producto,SKU,Categoria,Unidades,Ingresos (S/),Ganancia (S/),Margen (%)");
    for (const p of report.topByProfit) {
      lines.push(
        [
          escapeCsvCell(p.name),
          escapeCsvCell(p.sku),
          escapeCsvCell(p.categoryName),
          p.unitsSold,
          p.revenue.toFixed(2),
          p.profit.toFixed(2),
          p.marginPct.toFixed(1),
        ].join(",")
      );
    }

    // BOM UTF-8 para tildes correctas en Excel Windows
    const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `reporte-jelam-${report.range}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Reporte CSV descargado para Excel.");
  };

  const isNetPositive = report.kpis.netProfit >= 0;
  const totalOutflows = report.kpis.operatingExpenses + report.kpis.wasteLossValue;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Reportes y Ganancias
          </h1>
          <p className="text-sm text-muted-foreground">
            {report.rangeLabel} · Actualizado el{" "}
            <span className="font-mono text-xs">{report.generatedAtLima}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-border bg-muted/50 p-0.5">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleRangeChange(opt.value)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  report.range === opt.value
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button type="button" variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="size-3.5" />
            Exportar CSV
          </Button>
        </div>
      </div>

      {/* 4 KPIs financieros */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Ingresos totales</span>
              <Banknote className="size-4" />
            </div>
            <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {formatPEN(report.kpis.totalRevenue)}
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="font-mono">{report.kpis.salesCount}</span> ventas · Ticket
              prom.{" "}
              <span className="font-mono font-medium text-foreground">
                {formatPEN(report.kpis.avgTicket)}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Ganancia bruta</span>
              <TrendingUp className="size-4 text-success" />
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
                {formatPEN(report.kpis.grossProfit)}
              </p>
              <Badge
                variant="outline"
                className="border-success/25 bg-success/12 font-mono text-[11px] text-success tabular-nums"
              >
                {report.kpis.grossMarginPct.toFixed(1)}% margen
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Costo vendido:{" "}
              <span className="font-mono">{formatPEN(report.kpis.totalCost)}</span>
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Gastos operativos y mermas</span>
              <ArrowDownRight className="size-4 text-destructive" />
            </div>
            <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {formatPEN(totalOutflows)}
            </p>
            <p className="text-xs text-muted-foreground">
              Compras (inversión):{" "}
              <span className="font-mono font-medium text-foreground">
                {formatPEN(report.kpis.purchasesTotal)}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card className="border-primary/25 bg-card shadow-none">
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Ganancia neta estimada</span>
              <Wallet className="size-4 text-primary" />
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
                {formatPEN(report.kpis.netProfit)}
              </p>
              <Badge
                variant="outline"
                className={cn(
                  "text-[11px]",
                  isNetPositive
                    ? "border-success/25 bg-success/12 text-success"
                    : "border-destructive/25 bg-destructive/12 text-destructive"
                )}
              >
                {isNetPositive ? (
                  <ArrowUpRight className="mr-0.5 size-3" />
                ) : (
                  <ArrowDownRight className="mr-0.5 size-3" />
                )}
                {isNetPositive ? "Positivo" : "Negativo"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Bruta − gastos operativos − mermas
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Grid 2/3 Gráfico + 1/3 Medios de pago */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ReportTrendChart data={report.dailyTrend} rangeLabel={report.rangeLabel} />

        <Card className="border-border bg-card shadow-none">
          <CardHeader>
            <CardTitle className="text-base font-semibold tracking-tight">
              Cobros por medio de pago
            </CardTitle>
            <CardDescription>
              Proporción real de ingresos según canal de cobro.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3.5">
            {report.paymentBreakdown.map((row) => (
              <div key={row.method} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-foreground">{row.label}</span>
                  <div className="flex items-baseline gap-2 font-mono tabular-nums">
                    <span className="text-[11px] text-muted-foreground">
                      {row.sharePct.toFixed(1)}%
                    </span>
                    <span className="font-semibold text-foreground">
                      {formatPEN(row.amount)}
                    </span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${row.amount > 0 ? Math.max(4, row.sharePct) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      {/* Rentabilidad por categoría */}
      <Card className="border-border bg-card shadow-none">
        <CardHeader>
          <CardTitle className="text-base font-semibold tracking-tight">
            Rentabilidad por categoría
          </CardTitle>
          <CardDescription>
            Identifica qué rubros dejan mayor ganancia real a Papelería JELAM.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:px-6 sm:pb-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Categoría</TableHead>
                  <TableHead className="text-right">Unidades</TableHead>
                  <TableHead className="text-right">Ingresos</TableHead>
                  <TableHead className="text-right">Costo</TableHead>
                  <TableHead className="text-right">Ganancia</TableHead>
                  <TableHead className="text-right">Margen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.categoryPerformance.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      Aún no hay ventas en este periodo para agrupar por categoría.
                    </TableCell>
                  </TableRow>
                ) : (
                  categoriesPagination.paginatedItems.map((cat) => (
                    <TableRow key={cat.categoryName}>
                      <TableCell className="text-xs font-medium text-foreground">
                        {cat.categoryName}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {cat.unitsSold}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        {formatPEN(cat.revenue)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {formatPEN(cat.cost)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                        {formatPEN(cat.profit)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant="outline"
                          className={cn(
                            "font-mono text-[11px] tabular-nums",
                            cat.marginPct >= 25
                              ? "border-success/25 bg-success/12 text-success"
                              : cat.marginPct >= 0
                                ? "border-warning/25 bg-warning/15 text-warning"
                                : "border-destructive/25 bg-destructive/12 text-destructive"
                          )}
                        >
                          {cat.marginPct.toFixed(1)}%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            page={categoriesPagination.page}
            pageSize={categoriesPagination.pageSize}
            totalItems={categoriesPagination.totalItems}
            totalPages={categoriesPagination.totalPages}
            rangeStart={categoriesPagination.rangeStart}
            rangeEnd={categoriesPagination.rangeEnd}
            onPageChange={categoriesPagination.setPage}
            onPageSizeChange={categoriesPagination.handlePageSizeChange}
            itemLabel="categorías"
          />
        </CardContent>
      </Card>

      {/* Rankings y productos sin rotación */}
      <Card className="border-border bg-card shadow-none">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-semibold tracking-tight">
              Desempeño de productos
            </CardTitle>
            <CardDescription>
              Compara qué rota más rápido, qué deja más dinero y qué está estancado.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/50 p-0.5">
            <button
              type="button"
              onClick={() => {
                setRankingTab("profit");
                rankingsPagination.resetPage();
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                rankingTab === "profit"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <TrendingUp className="size-3.5" />
              Más rentables
            </button>
            <button
              type="button"
              onClick={() => {
                setRankingTab("units");
                rankingsPagination.resetPage();
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                rankingTab === "units"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Flame className="size-3.5" />
              Más vendidos
            </button>
            <button
              type="button"
              onClick={() => {
                setRankingTab("stagnant");
                stagnantPagination.resetPage();
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                rankingTab === "stagnant"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <PackageX className="size-3.5" />
              Sin rotación
              <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                {report.stagnantProducts.length}
              </span>
            </button>
          </div>
        </CardHeader>

        <CardContent className="p-0 sm:px-6 sm:pb-6">
          {rankingTab !== "stagnant" ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-10">#</TableHead>
                    <TableHead>Producto / Servicio</TableHead>
                    <TableHead>Categoría</TableHead>
                    <TableHead className="text-right">Unidades</TableHead>
                    <TableHead className="text-right">Ingresos</TableHead>
                    <TableHead className="text-right">Ganancia</TableHead>
                    <TableHead className="text-right">Margen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeRankings.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Sin datos de productos vendidos en este periodo.
                      </TableCell>
                    </TableRow>
                  ) : (
                    rankingsPagination.paginatedItems.map((item, idx) => {
                      const rank =
                        (rankingsPagination.page - 1) * rankingsPagination.pageSize +
                        idx +
                        1;
                      return (
                      <TableRow key={item.productId}>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {String(rank).padStart(2, "0")}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-xs font-medium text-foreground">
                              {item.name}
                            </span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {item.sku}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {item.categoryName}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          {item.unitsSold}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          {formatPEN(item.revenue)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                          {formatPEN(item.profit)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                          {item.marginPct.toFixed(1)}%
                        </TableCell>
                      </TableRow>
                    );
                    })
                  )}
                </TableBody>
              </Table>
              <TablePagination
                page={rankingsPagination.page}
                pageSize={rankingsPagination.pageSize}
                totalItems={rankingsPagination.totalItems}
                totalPages={rankingsPagination.totalPages}
                rangeStart={rankingsPagination.rangeStart}
                rangeEnd={rankingsPagination.rangeEnd}
                onPageChange={rankingsPagination.setPage}
                onPageSizeChange={rankingsPagination.handlePageSizeChange}
                itemLabel="productos"
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Producto</TableHead>
                    <TableHead>Categoría</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead className="text-right">Costo unit.</TableHead>
                    <TableHead className="text-right">Capital parado</TableHead>
                    <TableHead>Última venta</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.stagnantProducts.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Excelente: no hay productos físicos con stock sin rotación en los
                        últimos 30 días.
                      </TableCell>
                    </TableRow>
                  ) : (
                    stagnantPagination.paginatedItems.map((item) => (
                      <TableRow key={item.productId}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-xs font-medium text-foreground">
                              {item.name}
                            </span>
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {item.sku}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {item.categoryName}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          {item.stock}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                          {formatPEN(item.costPrice)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold text-warning tabular-nums">
                          {formatPEN(item.tiedCapital)}
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-muted-foreground">
                          {item.lastSaleAt ?? "Sin ventas"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <TablePagination
                page={stagnantPagination.page}
                pageSize={stagnantPagination.pageSize}
                totalItems={stagnantPagination.totalItems}
                totalPages={stagnantPagination.totalPages}
                rangeStart={stagnantPagination.rangeStart}
                rangeEnd={stagnantPagination.rangeEnd}
                onPageChange={stagnantPagination.setPage}
                onPageSizeChange={stagnantPagination.handlePageSizeChange}
                itemLabel="productos"
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
