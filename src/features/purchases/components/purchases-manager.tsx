"use client";

import { cn } from "cn";
import {
  AlertTriangle,
  Eye,
  History,
  PackagePlus,
  Plus,
  Receipt,
  Search,
  SlidersHorizontal,
  Truck,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import { formatLimaDateTime, formatPEN } from "@/lib/format";
import {
  usePurchasesManager,
  type KardexTypeFilter,
  type PurchasesTab,
} from "../hooks/use-purchases-manager";
import type { PurchasesOverview } from "../services/purchases.service";
import { PurchaseFormDialog } from "./purchase-form-dialog";
import { StockAdjustmentDialog } from "./stock-adjustment-dialog";

const KARDEX_TYPE_META: Record<string, { label: string; className: string }> = {
  purchase: {
    label: "Compra",
    className: "border-success/25 bg-success/12 text-success",
  },
  sale: {
    label: "Venta",
    className: "border-primary/25 bg-primary/10 text-primary",
  },
  adjustment_in: {
    label: "Entrada ajuste",
    className: "border-success/25 bg-success/12 text-success",
  },
  adjustment_out: {
    label: "Salida ajuste",
    className: "border-warning/25 bg-warning/15 text-warning",
  },
  waste: {
    label: "Merma",
    className: "border-destructive/25 bg-destructive/12 text-destructive",
  },
  sale_void: {
    label: "Anulación venta",
    className: "border-warning/25 bg-warning/15 text-warning",
  },
};

export function PurchasesManager({
  overview,
  initialTab = "purchases",
}: {
  overview: PurchasesOverview;
  initialTab?: PurchasesTab;
}) {
  const {
    activeTab,
    setActiveTab,
    purchaseOpen,
    setPurchaseOpen,
    prefillProductId,
    openPurchaseModal,
    adjustmentOpen,
    setAdjustmentOpen,
    detailPurchase,
    setDetailPurchase,
    kardexSearch,
    setKardexSearch,
    kardexType,
    setKardexType,
    filteredKardex,
    handleCreatePurchase,
    handleCreateAdjustment,
  } = usePurchasesManager(overview.kardex, initialTab);

  const purchasesPagination = usePagination(overview.purchases, 10);
  const restockPagination = usePagination(overview.lowStockProducts, 10);
  const kardexPagination = usePagination(filteredKardex, 10);

  const tabs: { value: PurchasesTab; label: string; count?: number }[] = [
    { value: "purchases", label: "Compras", count: overview.purchases.length },
    {
      value: "restock",
      label: "Por reponer",
      count: overview.lowStockProducts.length,
    },
    { value: "kardex", label: "Kardex", count: overview.kardex.length },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Compras, Reposición y Kardex
          </h1>
          <p className="text-sm text-muted-foreground">
            Registra compras a mayoristas con costo promedio ponderado, lista de
            reposición y mermas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAdjustmentOpen(true)}
          >
            <SlidersHorizontal className="size-3.5" />
            Ajuste / Merma
          </Button>
          <Button type="button" size="sm" onClick={() => openPurchaseModal(null)}>
            <Plus className="size-3.5" />
            Registrar compra
          </Button>
        </div>
      </div>

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Invertido en compras</span>
              <Truck className="size-4" />
            </div>
            <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {formatPEN(overview.summary.totalPurchasedAmount)}
            </p>
            <p className="text-xs text-muted-foreground">
              Últimas <span className="font-mono">{overview.summary.purchasesCount}</span>{" "}
              reposiciones registradas
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Compras registradas</span>
              <Receipt className="size-4" />
            </div>
            <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {overview.summary.purchasesCount}
            </p>
            <p className="text-xs text-muted-foreground">
              Con actualización automática de costos
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Por reponer</span>
              <AlertTriangle
                className={cn(
                  "size-4",
                  overview.summary.lowStockCount > 0
                    ? "text-warning"
                    : "text-muted-foreground"
                )}
              />
            </div>
            <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {overview.summary.lowStockCount}
            </p>
            <p className="text-xs text-muted-foreground">
              Productos físicos en stock bajo o 0
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Mermas recientes</span>
              <History className="size-4" />
            </div>
            <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {overview.summary.wasteCount}
            </p>
            <p className="text-xs text-muted-foreground">
              En los últimos movimientos del Kardex
            </p>
          </CardContent>
        </Card>
      </section>

      {/* Tabs */}
      <Card className="border-border bg-card shadow-none">
        <CardHeader className="flex flex-col gap-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/50 p-0.5">
              {tabs.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setActiveTab(tab.value)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    activeTab === tab.value
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === "number" && (
                    <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {activeTab === "kardex" && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-56">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={kardexSearch}
                    onChange={(e) => {
                      setKardexSearch(e.target.value);
                      kardexPagination.resetPage();
                    }}
                    placeholder="Buscar producto o motivo..."
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <select
                  value={kardexType}
                  onChange={(e) => {
                    setKardexType(e.target.value as KardexTypeFilter);
                    kardexPagination.resetPage();
                  }}
                  aria-label="Filtrar por tipo de movimiento"
                  className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs outline-none"
                >
                  <option value="all">Todos los tipos</option>
                  <option value="purchase">Compras (+)</option>
                  <option value="sale">Ventas (-)</option>
                  <option value="sale_void">Anulación venta (+)</option>
                  <option value="adjustment_in">Entrada ajuste (+)</option>
                  <option value="adjustment_out">Salida ajuste (-)</option>
                  <option value="waste">Merma (-)</option>
                </select>
              </div>
            )}
          </div>
          <CardTitle className="sr-only">Detalle de inventario</CardTitle>
          <CardDescription className="sr-only">
            Historial de compras, reposición y movimientos Kardex
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0 sm:px-6 sm:pb-6">
          {/* TAB 1: COMPRAS */}
          {activeTab === "purchases" && (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Fecha</TableHead>
                    <TableHead>Proveedor</TableHead>
                    <TableHead>Comprobante</TableHead>
                    <TableHead>Pago</TableHead>
                    <TableHead>Registró</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Detalle</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overview.purchases.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Todavía no hay compras registradas.
                      </TableCell>
                    </TableRow>
                  ) : (
                    purchasesPagination.paginatedItems.map((pur) => (
                      <TableRow key={pur.id}>
                        <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular-nums">
                          {formatLimaDateTime(pur.purchasedAt)}
                        </TableCell>
                        <TableCell className="text-xs font-medium text-foreground">
                          {pur.supplierName}
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-muted-foreground">
                          {pur.documentNumber ?? "—"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[11px]",
                              pur.paidFromCashRegister
                                ? "border-warning/25 bg-warning/15 text-warning"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            {pur.paidFromCashRegister ? "Caja chica" : "Externo"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {pur.userName}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                          {formatPEN(pur.totalAmount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => setDetailPurchase(pur)}
                          >
                            <Eye className="size-3" />
                            Ver
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <TablePagination
                page={purchasesPagination.page}
                pageSize={purchasesPagination.pageSize}
                totalItems={purchasesPagination.totalItems}
                totalPages={purchasesPagination.totalPages}
                rangeStart={purchasesPagination.rangeStart}
                rangeEnd={purchasesPagination.rangeEnd}
                onPageChange={purchasesPagination.setPage}
                onPageSizeChange={purchasesPagination.handlePageSizeChange}
                itemLabel="compras"
              />
            </div>
          )}

          {/* TAB 2: LISTA DE REPOSICIÓN */}
          {activeTab === "restock" && (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Producto</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead className="text-right">Último costo</TableHead>
                    <TableHead>Stock actual / mín.</TableHead>
                    <TableHead className="text-right">Acción</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overview.lowStockProducts.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Excelente: no hay productos con stock bajo en este momento.
                      </TableCell>
                    </TableRow>
                  ) : (
                    restockPagination.paginatedItems.map((prod) => (
                      <TableRow key={prod.id}>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-xs font-medium text-foreground">
                              {prod.name}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              {prod.categoryName ?? "Sin categoría"} · {prod.unitLabel}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-muted-foreground">
                          {prod.sku}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          {formatPEN(prod.costPrice)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn(
                              "font-mono text-[11px] tabular-nums",
                              prod.stock <= 0
                                ? "border-destructive/25 bg-destructive/12 text-destructive"
                                : "border-warning/25 bg-warning/15 text-warning"
                            )}
                          >
                            {prod.stock} / {prod.minStock}
                            {prod.stock <= 0 ? " · Agotado" : " · Bajo"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            size="xs"
                            onClick={() => openPurchaseModal(prod.id)}
                          >
                            <PackagePlus className="size-3" />
                            Reponer
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <TablePagination
                page={restockPagination.page}
                pageSize={restockPagination.pageSize}
                totalItems={restockPagination.totalItems}
                totalPages={restockPagination.totalPages}
                rangeStart={restockPagination.rangeStart}
                rangeEnd={restockPagination.rangeEnd}
                onPageChange={restockPagination.setPage}
                onPageSizeChange={restockPagination.handlePageSizeChange}
                itemLabel="productos"
              />
            </div>
          )}

          {/* TAB 3: KARDEX */}
          {activeTab === "kardex" && (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Fecha</TableHead>
                    <TableHead>Producto</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead className="text-right">Movimiento</TableHead>
                    <TableHead className="text-right">Saldo</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead>Usuario</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredKardex.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={7}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        No hay movimientos en el Kardex con estos filtros.
                      </TableCell>
                    </TableRow>
                  ) : (
                    kardexPagination.paginatedItems.map((mov) => {
                      const meta = KARDEX_TYPE_META[mov.type] ?? {
                        label: mov.type,
                        className: "bg-muted text-muted-foreground",
                      };
                      return (
                        <TableRow key={mov.id}>
                          <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular-nums">
                            {formatLimaDateTime(mov.createdAt)}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="text-xs font-medium text-foreground">
                                {mov.productName}
                              </span>
                              <span className="font-mono text-[10px] text-muted-foreground">
                                {mov.productSku}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={cn("text-[11px]", meta.className)}
                            >
                              {meta.label}
                            </Badge>
                          </TableCell>
                          <TableCell
                            className={cn(
                              "text-right font-mono text-xs font-semibold tabular-nums",
                              mov.quantityDelta >= 0 ? "text-success" : "text-destructive"
                            )}
                          >
                            {mov.quantityDelta > 0
                              ? `+${mov.quantityDelta}`
                              : mov.quantityDelta}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs tabular-nums">
                            {mov.stockAfter}
                          </TableCell>
                          <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground">
                            {mov.reason ?? "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {mov.userName}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
              <TablePagination
                page={kardexPagination.page}
                pageSize={kardexPagination.pageSize}
                totalItems={kardexPagination.totalItems}
                totalPages={kardexPagination.totalPages}
                rangeStart={kardexPagination.rangeStart}
                rangeEnd={kardexPagination.rangeEnd}
                onPageChange={kardexPagination.setPage}
                onPageSizeChange={kardexPagination.handlePageSizeChange}
                itemLabel="movimientos"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal registrar compra */}
      <PurchaseFormDialog
        open={purchaseOpen}
        onOpenChange={setPurchaseOpen}
        products={overview.products}
        activeRegister={overview.activeRegister}
        prefillProductId={prefillProductId}
        onSubmit={handleCreatePurchase}
      />

      {/* Modal ajuste / merma */}
      <StockAdjustmentDialog
        open={adjustmentOpen}
        onOpenChange={setAdjustmentOpen}
        products={overview.products}
        onSubmit={handleCreateAdjustment}
      />

      {/* Modal detalle de compra */}
      <Dialog
        open={Boolean(detailPurchase)}
        onOpenChange={(open) => {
          if (!open) setDetailPurchase(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{detailPurchase?.supplierName}</DialogTitle>
            <DialogDescription>
              {detailPurchase && formatLimaDateTime(detailPurchase.purchasedAt)}
              {detailPurchase?.documentNumber
                ? ` · ${detailPurchase.documentNumber}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {detailPurchase && (
            <div className="flex flex-col gap-3">
              <div className="rounded-lg border border-border">
                <ul className="divide-y divide-border">
                  {detailPurchase.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {item.productName}
                        </p>
                        <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                          {item.quantityUnits} und. × S/ {item.unitCost.toFixed(4)}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono font-semibold tabular-nums">
                        {formatPEN(item.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm font-semibold">
                <span>Total compra</span>
                <span className="font-mono tabular-nums">
                  {formatPEN(detailPurchase.totalAmount)}
                </span>
              </div>

              {detailPurchase.notes && (
                <p className="text-xs text-muted-foreground">
                  Nota: {detailPurchase.notes}
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDetailPurchase(null)}
            >
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
