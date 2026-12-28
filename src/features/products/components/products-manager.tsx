"use client";

import { cn } from "cn";
import {
  AlertTriangle,
  Archive,
  ChevronLeft,
  ChevronRight,
  Layers,
  Loader2,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  ScanBarcode,
  Sparkles,
  Tag,
  TrendingUp,
  Zap,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPEN } from "@/lib/format";
import {
  useProductsManager,
  type ProductTypeFilter,
  type StatusFilter,
  type StockFilter,
} from "../hooks/use-products-manager";
import type {
  CatalogCategory,
  CatalogProduct,
  CatalogSummary,
} from "../services/products.service";
import { CategoriesDialog } from "./categories-dialog";
import { ProductFormDialog } from "./product-form-dialog";
import { QuickScanDialog } from "./quick-scan-dialog";

type ProductsManagerProps = {
  products: CatalogProduct[];
  categories: CatalogCategory[];
  summary: CatalogSummary;
  isOwner: boolean;
  initialQuery: string;
};

export function ProductsManager({
  products,
  categories,
  summary,
  isOwner,
  initialQuery,
}: ProductsManagerProps) {
  const {
    search,
    categoryFilter,
    setCategoryFilter,
    typeFilter,
    setTypeFilter,
    stockFilter,
    setStockFilter,
    statusFilter,
    setStatusFilter,
    currentPage,
    totalPages,
    totalFiltered,
    rangeStart,
    rangeEnd,
    paginatedProducts,
    setPage,
    formOpen,
    setFormOpen,
    editingProduct,
    prefillBarcode,
    unmatchedBarcode,
    setUnmatchedBarcode,
    quickScanOpen,
    setQuickScanOpen,
    categoriesOpen,
    setCategoriesOpen,
    archiveTarget,
    setArchiveTarget,
    busyId,
    handleSearchChange,
    handleSearchKeyDown,
    openCreateDialog,
    openEditDialog,
    handleCreateProduct,
    handleUpdateProduct,
    handleToggleActive,
    handleToggleQuickAccess,
    handleArchiveProduct,
    handleCreateCategory,
    resetFilters,
  } = useProductsManager(products, initialQuery, isOwner);

  const alertCount = summary.lowStockCount + summary.outOfStockCount;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Catálogo de Productos y Servicios
          </h1>
          <p className="text-sm text-muted-foreground">
            {isOwner
              ? "Administra códigos de barras, costos, precios de venta, márgenes y stock mínimo."
              : "Consulta precios de venta al público, códigos de barras y stock disponible."}
          </p>
        </div>

        {isOwner && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCategoriesOpen(true)}
            >
              <Tag className="size-3.5" />
              Categorías
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQuickScanOpen(true)}
            >
              <ScanBarcode className="size-3.5 text-primary" />
              Alta rápida (Escáner)
            </Button>
            <Button type="button" size="sm" onClick={() => openCreateDialog("")}>
              <Plus className="size-3.5" />
              Nuevo producto
            </Button>
          </div>
        )}
      </div>

      {/* KPIs adaptados por rol */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Ítems activos</span>
              <Package className="size-4" />
            </div>
            <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {summary.totalActive}
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="font-mono">{summary.physicalCount}</span> físicos ·{" "}
              <span className="font-mono">{summary.serviceCount}</span> servicios
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-none">
          <CardContent className="flex flex-col gap-2 p-5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Alertas de stock</span>
              <AlertTriangle
                className={cn(
                  "size-4",
                  alertCount > 0 ? "text-warning" : "text-muted-foreground"
                )}
              />
            </div>
            <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {alertCount}
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="font-mono">{summary.outOfStockCount}</span> agotados ·{" "}
              <span className="font-mono">{summary.lowStockCount}</span> por reponer
            </p>
          </CardContent>
        </Card>

        {isOwner ? (
          <>
            <Card className="border-border bg-card shadow-none">
              <CardContent className="flex flex-col gap-2 p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Valor en stock (costo)</span>
                  <Layers className="size-4" />
                </div>
                <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
                  {formatPEN(summary.inventoryCostValue ?? 0)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Venta potencial:{" "}
                  <span className="font-mono font-medium text-foreground">
                    {formatPEN(summary.inventorySaleValue ?? 0)}
                  </span>
                </p>
              </CardContent>
            </Card>

            <Card className="border-border bg-card shadow-none">
              <CardContent className="flex flex-col gap-2 p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Margen promedio</span>
                  <TrendingUp className="size-4 text-success" />
                </div>
                <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
                  {(summary.avgMarginPercent ?? 0).toFixed(1)}%
                </p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-mono">{summary.quickAccessCount}</span> en acceso
                  rápido POS
                </p>
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            <Card className="border-border bg-card shadow-none">
              <CardContent className="flex flex-col gap-2 p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Acceso rápido POS</span>
                  <Zap className="size-4 text-primary" />
                </div>
                <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
                  {summary.quickAccessCount}
                </p>
                <p className="text-xs text-muted-foreground">
                  Copias, impresiones y artículos frecuentes
                </p>
              </CardContent>
            </Card>

            <Card className="border-border bg-card shadow-none">
              <CardContent className="flex flex-col gap-2 p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Categorías</span>
                  <Tag className="size-4" />
                </div>
                <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
                  {categories.length}
                </p>
                <p className="text-xs text-muted-foreground">
                  Lista de precios vigente en S/
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </section>

      {/* Banner si se escaneó un código no encontrado */}
      {isOwner && unmatchedBarcode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/25 bg-primary/5 px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5">
            <Sparkles className="size-4 shrink-0 text-primary" />
            <span>
              No existe ningún producto con el código{" "}
              <span className="rounded bg-background px-1.5 py-0.5 font-mono text-xs font-semibold">
                {unmatchedBarcode}
              </span>
              . ¿Quieres registrarlo ahora?
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setUnmatchedBarcode(null)}
            >
              Descartar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => openCreateDialog(unmatchedBarcode)}
            >
              <Plus className="size-3.5" />
              Registrar código
            </Button>
          </div>
        </div>
      )}

      {/* Tabla principal */}
      <Card className="border-border bg-card shadow-none">
        <CardHeader className="flex flex-col gap-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <CardTitle className="text-base font-semibold tracking-tight">
                Lista de productos y servicios
              </CardTitle>
              <CardDescription>
                Escanea directamente en el buscador o filtra por categoría y stock.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="self-start text-xs text-muted-foreground hover:text-foreground sm:self-auto"
            >
              <RotateCcw className="size-3.5" />
              Limpiar filtros
            </Button>
          </div>

          {/* Barra de búsqueda y filtros */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <ScanBarcode className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Buscar o escanear..."
                className="pl-8"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filtrar por categoría"
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">Todas las categorías</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as ProductTypeFilter)}
              aria-label="Filtrar por tipo"
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">Productos y servicios</option>
              <option value="product">Solo productos físicos</option>
              <option value="service">Solo servicios</option>
            </select>

            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as StockFilter)}
              aria-label="Filtrar por stock"
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">Todo el inventario</option>
              <option value="low">Stock bajo</option>
              <option value="out">Agotados (0)</option>
              <option value="quick">Acceso rápido POS</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              aria-label="Filtrar por estado"
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="active">Solo activos</option>
              <option value="inactive">Solo inactivos</option>
              <option value="all">Activos e inactivos</option>
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0 sm:px-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Producto / Servicio</TableHead>
                  <TableHead>Código</TableHead>
                  {isOwner && <TableHead className="text-right">Costo</TableHead>}
                  <TableHead className="text-right">Venta</TableHead>
                  {isOwner && <TableHead className="text-right">Margen</TableHead>}
                  <TableHead>Stock</TableHead>
                  <TableHead>Estado</TableHead>
                  {isOwner && (
                    <TableHead className="w-10 text-right">
                      <span className="sr-only">Acciones</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>

              <TableBody>
                {paginatedProducts.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={isOwner ? 8 : 5}
                      className="py-12 text-center text-sm text-muted-foreground"
                    >
                      No se encontraron productos con estos filtros.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedProducts.map((item) => {
                    const cost = item.costPrice ?? 0;
                    const profit = item.salePrice - cost;
                    const marginPct =
                      item.salePrice > 0 ? (profit / item.salePrice) * 100 : 0;
                    const isLowStock =
                      item.type === "product" &&
                      item.stock > 0 &&
                      item.stock <= item.minStock;
                    const isOutOfStock = item.type === "product" && item.stock <= 0;
                    const isBusy = busyId === item.id;

                    return (
                      <TableRow key={item.id} className={cn(!item.isActive && "opacity-65")}>
                        <TableCell className="min-w-[210px]">
                          <div className="flex flex-col gap-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium text-foreground">
                                {item.name}
                              </span>
                              {item.type === "service" && (
                                <Badge variant="outline" className="text-[10px]">
                                  Servicio
                                </Badge>
                              )}
                              {item.isQuickAccess && (
                                <Badge
                                  variant="outline"
                                  className="border-primary/25 bg-primary/10 text-[10px] text-primary"
                                >
                                  <Zap className="mr-0.5 size-2.5" />
                                  Rápido
                                </Badge>
                              )}
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {item.categoryName ?? "Sin categoría"} · {item.unitLabel}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="whitespace-nowrap">
                          <div className="flex flex-col gap-0.5 font-mono text-[11px]">
                            <span className="text-foreground">{item.sku}</span>
                            <span className="text-muted-foreground">
                              {item.barcode ?? "Sin barras"}
                            </span>
                          </div>
                        </TableCell>

                        {isOwner && (
                          <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                            {formatPEN(cost)}
                          </TableCell>
                        )}

                        <TableCell className="text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                          {formatPEN(item.salePrice)}
                        </TableCell>

                        {isOwner && (
                          <TableCell className="text-right">
                            <Badge
                              variant="outline"
                              className={cn(
                                "font-mono text-[11px] tabular-nums",
                                item.salePrice <= 0 && "bg-muted text-muted-foreground",
                                item.salePrice > 0 &&
                                  profit < 0 &&
                                  "border-destructive/25 bg-destructive/12 text-destructive",
                                item.salePrice > 0 &&
                                  profit === 0 &&
                                  "border-warning/25 bg-warning/15 text-warning",
                                item.salePrice > 0 &&
                                  profit > 0 &&
                                  "border-success/25 bg-success/12 text-success"
                              )}
                            >
                              {item.salePrice > 0 ? `${marginPct.toFixed(0)}%` : "—"}
                            </Badge>
                          </TableCell>
                        )}

                        <TableCell className="whitespace-nowrap">
                          {item.type === "service" ? (
                            <span className="font-mono text-xs text-muted-foreground">
                              Ilimitado
                            </span>
                          ) : (
                            <Badge
                              variant="outline"
                              className={cn(
                                "font-mono text-[11px] tabular-nums",
                                isOutOfStock &&
                                  "border-destructive/25 bg-destructive/12 text-destructive",
                                isLowStock &&
                                  "border-warning/25 bg-warning/15 text-warning",
                                !isOutOfStock &&
                                  !isLowStock &&
                                  "border-success/25 bg-success/12 text-success"
                              )}
                            >
                              {item.stock} {isOutOfStock ? "· Agotado" : isLowStock ? "· Bajo" : ""}
                            </Badge>
                          )}
                        </TableCell>

                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[11px]",
                              item.isActive
                                ? "border-success/25 bg-success/12 text-success"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            {item.isActive ? "Activo" : "Inactivo"}
                          </Badge>
                        </TableCell>

                        {isOwner && (
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger
                                render={
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    disabled={isBusy}
                                    aria-label={`Acciones de ${item.name}`}
                                  />
                                }
                              >
                                {isBusy ? (
                                  <Loader2 className="size-4 animate-spin" />
                                ) : (
                                  <MoreHorizontal className="size-4" />
                                )}
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-48">
                                <DropdownMenuGroup>
                                  <DropdownMenuItem onClick={() => openEditDialog(item)}>
                                    <Pencil className="size-4" />
                                    Editar producto
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleToggleQuickAccess(item)}
                                  >
                                    <Zap className="size-4" />
                                    {item.isQuickAccess
                                      ? "Quitar de rápido"
                                      : "Marcar acceso rápido"}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleToggleActive(item)}
                                  >
                                    <Power className="size-4" />
                                    {item.isActive ? "Desactivar" : "Reactivar"}
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => setArchiveTarget(item)}
                                  >
                                    <Archive className="size-4" />
                                    Archivar
                                  </DropdownMenuItem>
                                </DropdownMenuGroup>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:px-0">
            <span className="font-mono tabular-nums">
              Mostrando {rangeStart}–{rangeEnd} de {totalFiltered}
            </span>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-3.5" />
                Anterior
              </Button>
              <span className="px-2 font-mono text-[11px] tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Siguiente
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modales exclusivos de dueños */}
      {isOwner && (
        <>
          <ProductFormDialog
            open={formOpen}
            onOpenChange={setFormOpen}
            categories={categories}
            editingProduct={editingProduct}
            prefillBarcode={prefillBarcode}
            onCreate={handleCreateProduct}
            onUpdate={handleUpdateProduct}
          />

          <QuickScanDialog
            open={quickScanOpen}
            onOpenChange={setQuickScanOpen}
            categories={categories}
            onCreate={handleCreateProduct}
          />

          <CategoriesDialog
            open={categoriesOpen}
            onOpenChange={setCategoriesOpen}
            categories={categories}
            onCreateCategory={handleCreateCategory}
          />

          <Dialog
            open={Boolean(archiveTarget)}
            onOpenChange={(open) => {
              if (!open) setArchiveTarget(null);
            }}
          >
            <DialogContent className="sm:max-w-sm">
              <DialogHeader>
                <DialogTitle>Archivar producto</DialogTitle>
                <DialogDescription>
                  ¿Seguro que deseas archivar{" "}
                  <strong className="text-foreground">{archiveTarget?.name}</strong>? Se
                  ocultará del catálogo y su código de barras quedará libre para
                  reutilizarse.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setArchiveTarget(null)}
                  disabled={Boolean(busyId)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleArchiveProduct}
                  disabled={Boolean(busyId)}
                >
                  {busyId && <Loader2 className="animate-spin" />}
                  Sí, archivar
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
