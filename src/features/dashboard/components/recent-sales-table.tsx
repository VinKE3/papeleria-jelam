"use client";

import { toast } from "sonner";
import { cn } from "cn";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  MoreHorizontal,
  Printer,
  Receipt,
  Search,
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
  useRecentSalesTable,
  type PaymentFilter,
  type StatusFilter,
} from "../hooks/use-recent-sales-table";
import type {
  PaymentMethodKey,
  RecentSaleRow,
  SaleRowStatus,
} from "../types/dashboard.types";

const PAYMENT_LABELS: Record<PaymentMethodKey, string> = {
  cash: "Efectivo",
  yape: "Yape",
  plin: "Plin",
  transfer: "Transferencia",
  card: "Tarjeta",
  mixed: "Mixto",
};

const STATUS_META: Record<SaleRowStatus, { label: string; className: string }> = {
  completed: {
    label: "Completado",
    className: "bg-success/12 text-success border-success/20",
  },
  pending: {
    label: "Pendiente",
    className: "bg-warning/15 text-warning border-warning/25",
  },
  voided: {
    label: "Anulado",
    className: "bg-destructive/12 text-destructive border-destructive/20",
  },
};

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "completed", label: "Completado" },
  { value: "pending", label: "Pendiente" },
  { value: "voided", label: "Anulado" },
];

export function RecentSalesTable({ rows }: { rows: RecentSaleRow[] }) {
  const {
    search,
    statusFilter,
    paymentFilter,
    currentPage,
    totalPages,
    totalFiltered,
    rangeStart,
    rangeEnd,
    paginatedRows,
    selectedSale,
    setSelectedSale,
    handleSearchChange,
    handleStatusChange,
    handlePaymentChange,
    setPage,
  } = useRecentSalesTable(rows);

  const handleCopyTicket = async (ticketCode: string) => {
    try {
      await navigator.clipboard.writeText(ticketCode);
      toast.success(`Ticket ${ticketCode} copiado al portapapeles`);
    } catch {
      toast.error("No se pudo copiar el número de ticket");
    }
  };

  return (
    <>
      <Card className="border-border bg-card shadow-none">
        <CardHeader className="flex flex-col gap-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <CardTitle className="text-base font-semibold tracking-tight">
                Ventas recientes
              </CardTitle>
              <CardDescription>
                Historial filtrable por estado, medio de pago o producto.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/50 p-0.5">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => handleStatusChange(tab.value)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    statusFilter === tab.value
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Buscar ticket, producto o cajero..."
                className="pl-8"
              />
            </div>

            <select
              value={paymentFilter}
              onChange={(e) => handlePaymentChange(e.target.value as PaymentFilter)}
              aria-label="Filtrar por medio de pago"
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="all">Todos los pagos</option>
              <option value="cash">Efectivo</option>
              <option value="yape">Yape</option>
              <option value="plin">Plin</option>
              <option value="transfer">Transferencia</option>
              <option value="card">Tarjeta</option>
              <option value="mixed">Mixto</option>
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0 sm:px-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Ticket</TableHead>
                  <TableHead>Artículos / Servicio</TableHead>
                  <TableHead>Atendido por</TableHead>
                  <TableHead>Pago</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Fecha y hora</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="w-10 text-right">
                    <span className="sr-only">Acciones</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      No hay ventas que coincidan con los filtros actuales.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedRows.map((row) => {
                    const statusMeta = STATUS_META[row.status];
                    return (
                      <TableRow key={row.id}>
                        <TableCell className="font-mono text-xs font-medium text-foreground">
                          {row.ticketCode}
                        </TableCell>
                        <TableCell className="max-w-[260px] truncate text-xs text-foreground">
                          {row.itemsSummary}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.cashierName}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px] font-normal">
                            {PAYMENT_LABELS[row.paymentMethod]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn("text-[11px] font-medium", statusMeta.className)}
                          >
                            {statusMeta.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular-nums">
                          {row.dateTimeLabel}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold text-foreground tabular-nums">
                          {formatPEN(row.total)}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-xs"
                                  aria-label={`Acciones de ${row.ticketCode}`}
                                />
                              }
                            >
                              <MoreHorizontal className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuGroup>
                                <DropdownMenuItem onClick={() => setSelectedSale(row)}>
                                  <Receipt className="size-4" />
                                  Ver ticket (58mm)
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => handleCopyTicket(row.ticketCode)}
                                >
                                  <Copy className="size-4" />
                                  Copiar N° de ticket
                                </DropdownMenuItem>
                              </DropdownMenuGroup>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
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

      {/* Vista previa de ticket térmico 58mm */}
      <Dialog
        open={Boolean(selectedSale)}
        onOpenChange={(open) => {
          if (!open) setSelectedSale(null);
        }}
      >
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle>Ticket {selectedSale?.ticketCode}</DialogTitle>
            <DialogDescription>
              Vista previa opcional para ticketera térmica (58mm).
            </DialogDescription>
          </DialogHeader>

          {selectedSale && (
            <div
              id="ticket-print-area"
              className="rounded-lg border border-dashed border-border bg-muted/30 p-4 font-mono text-[11px] leading-relaxed text-foreground"
            >
              <div className="border-b border-dashed border-border pb-2 text-center">
                <p className="text-sm font-bold tracking-tight">PAPELERÍA JELAM</p>
                <p className="text-[10px] text-muted-foreground">
                  Copias · Útiles · Juguetes · Golosinas
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {selectedSale.dateTimeLabel}
                </p>
              </div>

              <div className="flex justify-between py-2 text-[10px] text-muted-foreground">
                <span>Ticket: {selectedSale.ticketCode}</span>
                <span>{PAYMENT_LABELS[selectedSale.paymentMethod]}</span>
              </div>

              <div className="border-y border-dashed border-border py-2">
                {selectedSale.items.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-start justify-between gap-2 py-0.5"
                  >
                    <span className="truncate">
                      {item.quantity}x {item.name}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatPEN(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-0.5 pt-2">
                <div className="flex justify-between text-xs font-bold">
                  <span>TOTAL</span>
                  <span className="tabular-nums">{formatPEN(selectedSale.total)}</span>
                </div>
                {typeof selectedSale.cashReceived === "number" && (
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>Recibido</span>
                    <span className="tabular-nums">
                      {formatPEN(selectedSale.cashReceived)}
                    </span>
                  </div>
                )}
                {typeof selectedSale.changeGiven === "number" && (
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>Vuelto</span>
                    <span className="tabular-nums">
                      {formatPEN(selectedSale.changeGiven)}
                    </span>
                  </div>
                )}
              </div>

              <p className="mt-3 text-center text-[10px] text-muted-foreground">
                Atendido por: {selectedSale.cashierName}
                <br />
                ¡Gracias por su compra!
              </p>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSelectedSale(null)}
            >
              Cerrar
            </Button>
            <Button type="button" onClick={() => window.print()}>
              <Printer className="size-4" />
              Imprimir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
