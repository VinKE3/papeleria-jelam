"use client";

import Link from "next/link";
import { cn } from "cn";
import {
  AlertTriangle,
  Ban,
  Banknote,
  CreditCard,
  Layers,
  Loader2,
  Minus,
  Plus,
  Receipt,
  ScanBarcode,
  ShoppingCart,
  Smartphone,
  Trash2,
  Wallet,
  X,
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
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { TablePagination } from "@/components/shared/table-pagination";
import { usePagination } from "@/hooks/use-pagination";
import { formatLimaDateTime, formatPEN } from "@/lib/format";
import { usePosTerminal } from "../hooks/use-pos-terminal";
import type {
  PosPaymentMethod,
  SinglePaymentMethod,
} from "../schemas/pos.schema";
import type { PosInitialData } from "../services/pos.service";
import { TicketReceiptDialog } from "./ticket-receipt-dialog";

const PAYMENT_OPTIONS: {
  value: PosPaymentMethod;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: "cash", label: "Efectivo", icon: Banknote },
  { value: "yape", label: "Yape", icon: Smartphone },
  { value: "plin", label: "Plin", icon: Smartphone },
  { value: "transfer", label: "Transf.", icon: Wallet },
  { value: "card", label: "Tarjeta", icon: CreditCard },
  { value: "mixed", label: "Mixto", icon: Layers },
];

const PAYMENT_SHORT_LABELS: Record<string, string> = {
  cash: "Efectivo",
  yape: "Yape",
  plin: "Plin",
  transfer: "Transferencia",
  card: "Tarjeta",
  mixed: "Mixto",
};

const QUICK_CASH_BILLS = [5, 10, 20, 50, 100];

export function PosTerminal({
  data,
  isOwner,
}: {
  data: PosInitialData;
  isOwner: boolean;
}) {
  const hasOpenRegister = Boolean(data.activeRegister);
  const pos = usePosTerminal(data.products, hasOpenRegister);
  const shiftSalesPagination = usePagination(data.shiftSales, 10);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Punto de Venta (POS)
            </h1>
            {data.activeRegister ? (
              <Badge
                variant="outline"
                className="border-success/25 bg-success/12 text-success"
              >
                Caja abierta
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="border-warning/25 bg-warning/15 text-warning"
              >
                Caja cerrada
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Escanea productos con el lector de barras o usa los botones rápidos (pulsa{" "}
            <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px]">
              F2
            </kbd>{" "}
            para enfocar el escáner).
          </p>
        </div>

        <Button
          nativeButton={false}
          variant="outline"
          size="sm"
          render={<Link href="/dashboard/caja" />}
        >
          <Wallet className="size-3.5" />
          Ir a Caja Chica
        </Button>
      </div>

      {/* Aviso si caja cerrada */}
      {!hasOpenRegister && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm">
          <div className="flex items-center gap-2.5 text-foreground">
            <AlertTriangle className="size-4 shrink-0 text-warning" />
            <span>
              Debes abrir la <strong>Caja Chica</strong> del día antes de cobrar ventas.
            </span>
          </div>
          <Button
            nativeButton={false}
            size="sm"
            render={<Link href="/dashboard/caja" />}
          >
            Abrir caja ahora
          </Button>
        </div>
      )}

      {/* Grid principal 2 columnas */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Izquierda: Escáner, acceso rápido y catálogo */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          {/* Input escáner */}
          <div className="relative">
            <ScanBarcode className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-primary" />
            <Input
              id="pos-scanner-input"
              autoFocus
              value={pos.search}
              onChange={(e) => pos.setSearch(e.target.value)}
              onKeyDown={pos.handleSearchKeyDown}
              placeholder="Escanea código de barras o busca producto/SKU... (F2)"
              className="h-11 rounded-xl border-border bg-card pl-10 pr-10 text-sm shadow-xs"
            />
            {pos.search && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => pos.setSearch("")}
                className="absolute top-1/2 right-2 -translate-y-1/2"
                aria-label="Limpiar búsqueda"
              >
                <X className="size-3.5" />
              </Button>
            )}
          </div>

          {/* Botones de acceso rápido */}
          {pos.quickAccessItems.length > 0 && (
            <Card className="border-border bg-card shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  <Zap className="size-3.5 text-primary" />
                  Acceso rápido (1 clic)
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {pos.quickAccessItems.map((item) => {
                  const out = item.type === "product" && item.stock <= 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={out}
                      onClick={() => pos.addToCart(item)}
                      className={cn(
                        "flex flex-col items-start gap-1 rounded-lg border border-border bg-background p-2.5 text-left transition-colors",
                        out
                          ? "cursor-not-allowed opacity-50"
                          : "hover:border-primary/40 hover:bg-accent/50 active:scale-[0.99]"
                      )}
                    >
                      <span className="line-clamp-1 text-xs font-medium text-foreground">
                        {item.name}
                      </span>
                      <span className="font-mono text-sm font-semibold text-primary tabular-nums">
                        {formatPEN(item.salePrice)}
                      </span>
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Filtro por categoría */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <Button
              type="button"
              variant={pos.categoryFilter === "all" ? "default" : "outline"}
              size="xs"
              onClick={() => pos.setCategoryFilter("all")}
            >
              Todos
            </Button>
            {data.categories.map((cat) => (
              <Button
                key={cat.id}
                type="button"
                variant={pos.categoryFilter === cat.id ? "default" : "outline"}
                size="xs"
                onClick={() => pos.setCategoryFilter(cat.id)}
              >
                {cat.name}
              </Button>
            ))}
          </div>

          {/* Grilla de productos */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {pos.filteredProducts.length === 0 ? (
              <div className="col-span-full rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
                No se encontraron productos con esa búsqueda.
              </div>
            ) : (
              pos.filteredProducts.map((item) => {
                const isOut = item.type === "product" && item.stock <= 0;
                const isLow =
                  item.type === "product" &&
                  item.stock > 0 &&
                  item.stock <= item.minStock;

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isOut}
                    onClick={() => pos.addToCart(item)}
                    className={cn(
                      "flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-3 text-left transition-colors",
                      isOut
                        ? "cursor-not-allowed opacity-50"
                        : "hover:border-primary/40 hover:bg-accent/40 active:scale-[0.99]"
                    )}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="line-clamp-2 text-xs font-medium leading-snug text-foreground">
                        {item.name}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {item.barcode ?? item.sku}
                      </span>
                    </div>

                    <div className="flex items-end justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                        {formatPEN(item.salePrice)}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "px-1.5 py-0 font-mono text-[10px] tabular-nums",
                          item.type === "service" && "text-muted-foreground",
                          isOut &&
                            "border-destructive/25 bg-destructive/12 text-destructive",
                          isLow && "border-warning/25 bg-warning/15 text-warning",
                          item.type === "product" &&
                            !isOut &&
                            !isLow &&
                            "border-success/25 bg-success/12 text-success"
                        )}
                      >
                        {item.type === "service" ? "Serv." : isOut ? "Agot." : item.stock}
                      </Badge>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Derecha: Carrito y panel de cobro */}
        <div className="lg:col-span-5">
          <Card className="sticky top-20 border-border bg-card shadow-none">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <ShoppingCart className="size-4 text-primary" />
                  Venta actual
                </CardTitle>
                <CardDescription>
                  <span className="font-mono">
                    {pos.cart.reduce((acc, i) => acc + i.quantity, 0)}
                  </span>{" "}
                  ítem(s) en el ticket
                </CardDescription>
              </div>
              {pos.cart.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={pos.clearCart}
                >
                  <Trash2 className="size-3.5" />
                  Vaciar
                </Button>
              )}
            </CardHeader>

            <CardContent className="flex flex-col gap-4">
              {/* Lista carrito */}
              <div className="max-h-[260px] overflow-y-auto rounded-lg border border-border bg-background/50">
                {pos.cart.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-1 py-10 text-center text-xs text-muted-foreground">
                    <ScanBarcode className="size-6 opacity-40" />
                    <p>Escanea o toca un producto para agregarlo</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-border">
                    {pos.cart.map((item) => (
                      <li
                        key={item.productId}
                        className="flex items-center justify-between gap-2 p-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-foreground">
                            {item.name}
                          </p>
                          <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                            {formatPEN(item.unitPrice)} c/u
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-xs"
                            onClick={() => pos.updateCartQty(item.productId, item.quantity - 1)}
                            aria-label={`Restar ${item.name}`}
                          >
                            <Minus className="size-3" />
                          </Button>
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) =>
                              pos.updateCartQty(
                                item.productId,
                                Number.parseInt(e.target.value || "1", 10) || 1
                              )
                            }
                            className="h-6 w-12 px-1 text-center font-mono text-xs tabular-nums"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-xs"
                            onClick={() => pos.updateCartQty(item.productId, item.quantity + 1)}
                            aria-label={`Sumar ${item.name}`}
                          >
                            <Plus className="size-3" />
                          </Button>
                        </div>

                        <div className="flex w-16 shrink-0 flex-col items-end">
                          <span className="font-mono text-xs font-semibold tabular-nums">
                            {formatPEN(item.unitPrice * item.quantity)}
                          </span>
                          <button
                            type="button"
                            onClick={() => pos.removeFromCart(item.productId)}
                            className="text-[10px] text-muted-foreground hover:text-destructive"
                          >
                            Quitar
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Descuento y totales */}
              <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/35 p-3 text-xs">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">
                    {formatPEN(pos.subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-muted-foreground">
                  <label htmlFor="pos-discount">Descuento (S/)</label>
                  <Input
                    id="pos-discount"
                    type="number"
                    step="0.10"
                    min="0"
                    value={pos.discountInput}
                    onChange={(e) => pos.setDiscountInput(e.target.value)}
                    placeholder="0.00"
                    className="h-7 w-24 bg-background text-right font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="flex items-baseline justify-between border-t border-border pt-2">
                  <span className="text-sm font-semibold text-foreground">TOTAL</span>
                  <span className="font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
                    {formatPEN(pos.total)}
                  </span>
                </div>
              </div>

              {/* Medio de pago */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-foreground">Medio de pago</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {PAYMENT_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = pos.paymentMethod === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => pos.setPaymentMethod(opt.value)}
                        className={cn(
                          "flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors",
                          active
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <Icon className="size-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Calculadora de vuelto (Efectivo) */}
              {pos.paymentMethod === "cash" && (
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="pos-cash-received"
                      className="text-xs font-medium text-foreground"
                    >
                      Paga con (S/)
                    </label>
                    <Input
                      id="pos-cash-received"
                      type="number"
                      step="0.10"
                      min="0"
                      value={pos.cashReceivedInput}
                      onChange={(e) => pos.setCashReceivedInput(e.target.value)}
                      placeholder={pos.total.toFixed(2)}
                      className="h-8 w-28 text-right font-mono text-sm font-semibold tabular-nums"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => pos.setCashReceivedInput(pos.total.toFixed(2))}
                    >
                      Exacto
                    </Button>
                    {QUICK_CASH_BILLS.map((bill) => (
                      <Button
                        key={bill}
                        type="button"
                        variant="outline"
                        size="xs"
                        className="font-mono tabular-nums"
                        onClick={() => pos.setCashReceivedInput(String(bill))}
                      >
                        S/ {bill}
                      </Button>
                    ))}
                  </div>

                  {pos.hasCashReceived && pos.total > 0 && (
                    <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
                      <span className="text-muted-foreground">Vuelto:</span>
                      <span
                        className={cn(
                          "font-mono text-base font-bold tabular-nums",
                          pos.changeDue >= 0 ? "text-success" : "text-destructive"
                        )}
                      >
                        {pos.changeDue >= 0
                          ? formatPEN(pos.changeDue)
                          : `Falta ${formatPEN(Math.abs(pos.changeDue))}`}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Pago mixto */}
              {pos.paymentMethod === "mixed" && (
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">Combinar pagos</span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "font-mono text-[10px] tabular-nums",
                        Math.abs(pos.mixedRemaining) < 0.005
                          ? "border-success/25 bg-success/12 text-success"
                          : "border-warning/25 bg-warning/15 text-warning"
                      )}
                    >
                      {Math.abs(pos.mixedRemaining) < 0.005
                        ? "Cuadrado"
                        : `Falta ${formatPEN(pos.mixedRemaining)}`}
                    </Badge>
                  </div>

                  {pos.mixedPayments.map((row) => (
                    <div key={row.id} className="flex items-center gap-1.5">
                      <select
                        value={row.method}
                        onChange={(e) =>
                          pos.updateMixedPayment(row.id, {
                            method: e.target.value as SinglePaymentMethod,
                          })
                        }
                        className="h-8 flex-1 rounded-lg border border-input bg-background px-2 text-xs outline-none"
                      >
                        <option value="cash">Efectivo</option>
                        <option value="yape">Yape</option>
                        <option value="plin">Plin</option>
                        <option value="transfer">Transferencia</option>
                        <option value="card">Tarjeta</option>
                      </select>
                      <Input
                        type="number"
                        step="0.10"
                        min="0"
                        value={row.amount}
                        onChange={(e) =>
                          pos.updateMixedPayment(row.id, { amount: e.target.value })
                        }
                        placeholder="0.00"
                        className="h-8 w-24 text-right font-mono text-xs tabular-nums"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => pos.fillRemainingInRow(row.id)}
                        title="Completar saldo restante"
                      >
                        Resto
                      </Button>
                      {pos.mixedPayments.length > 2 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => pos.removeMixedPaymentRow(row.id)}
                        >
                          <X className="size-3" />
                        </Button>
                      )}
                    </div>
                  ))}

                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="self-start"
                    onClick={pos.addMixedPaymentRow}
                  >
                    <Plus className="size-3" />
                    Agregar otro medio
                  </Button>
                </div>
              )}

              {/* Botón cobrar */}
              <Button
                type="button"
                size="lg"
                className="h-11 w-full text-sm font-semibold"
                disabled={!hasOpenRegister || pos.cart.length === 0 || pos.isSubmitting}
                onClick={pos.handleCheckout}
              >
                {pos.isSubmitting ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Procesando venta...
                  </>
                ) : (
                  <>
                    <Receipt className="size-4" />
                    Cobrar {formatPEN(pos.total)}
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Ventas del turno actual */}
      <Card className="border-border bg-card shadow-none">
        <CardHeader>
          <CardTitle className="text-base font-semibold tracking-tight">
            Ventas del turno actual
          </CardTitle>
          <CardDescription>
            Últimas <span className="font-mono">{data.shiftSales.length}</span> ventas
            registradas en la caja abierta.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:px-6 sm:pb-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Ticket</TableHead>
                  <TableHead>Artículos</TableHead>
                  <TableHead>Pago</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Hora</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.shiftSales.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      Todavía no hay ventas en este turno.
                    </TableCell>
                  </TableRow>
                ) : (
                  shiftSalesPagination.paginatedItems.map((sale) => (
                    <TableRow key={sale.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {sale.ticketCode}
                      </TableCell>
                      <TableCell className="max-w-[260px] truncate text-xs text-foreground">
                        {sale.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[11px] font-normal">
                          {PAYMENT_SHORT_LABELS[sale.paymentMethod] ?? sale.paymentMethod}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[11px]",
                            sale.status === "completed"
                              ? "border-success/25 bg-success/12 text-success"
                              : "border-destructive/25 bg-destructive/12 text-destructive"
                          )}
                        >
                          {sale.status === "completed" ? "Completado" : "Anulado"}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular-nums">
                        {formatLimaDateTime(sale.createdAt).split(",")[1]?.trim() ??
                          formatLimaDateTime(sale.createdAt)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                        {formatPEN(sale.total)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => pos.openExistingReceipt(sale)}
                          >
                            <Receipt className="size-3" />
                            Ticket
                          </Button>
                          {isOwner && sale.status === "completed" && (
                            <Button
                              type="button"
                              variant="destructive"
                              size="xs"
                              onClick={() => {
                                pos.setVoidTarget(sale);
                                pos.setVoidReason("");
                              }}
                            >
                              <Ban className="size-3" />
                              Anular
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            page={shiftSalesPagination.page}
            pageSize={shiftSalesPagination.pageSize}
            totalItems={shiftSalesPagination.totalItems}
            totalPages={shiftSalesPagination.totalPages}
            rangeStart={shiftSalesPagination.rangeStart}
            rangeEnd={shiftSalesPagination.rangeEnd}
            onPageChange={shiftSalesPagination.setPage}
            onPageSizeChange={shiftSalesPagination.handlePageSizeChange}
            itemLabel="ventas"
          />
        </CardContent>
      </Card>

      {/* Ticket térmico 58mm */}
      <TicketReceiptDialog
        sale={pos.receiptSale}
        justCreated={pos.receiptJustCreated}
        onClose={pos.closeReceipt}
      />

      {/* Modal anulación (solo dueños) */}
      <Dialog
        open={Boolean(pos.voidTarget)}
        onOpenChange={(open) => {
          if (!open) pos.setVoidTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Anular venta {pos.voidTarget?.ticketCode}</DialogTitle>
            <DialogDescription>
              Se devolverá el stock de los productos físicos y se descontará del
              arqueo de la caja abierta.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="void-reason" className="text-xs font-medium text-foreground">
              Motivo de anulación
            </label>
            <Textarea
              id="void-reason"
              value={pos.voidReason}
              onChange={(e) => pos.setVoidReason(e.target.value)}
              placeholder="Ej. Error al cobrar / cliente cambió de producto"
              rows={2}
              disabled={pos.isVoiding}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => pos.setVoidTarget(null)}
              disabled={pos.isVoiding}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={pos.isVoiding}
              onClick={pos.handleConfirmVoid}
            >
              {pos.isVoiding && <Loader2 className="animate-spin" />}
              Confirmar anulación
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
