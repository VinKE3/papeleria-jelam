"use client";

import { CheckCircle2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatLimaDateTime, formatPEN } from "@/lib/format";
import type { PosShiftSale } from "../services/pos.service";

const PAYMENT_LABELS: Record<string, string> = {
  cash: "Efectivo",
  yape: "Yape",
  plin: "Plin",
  transfer: "Transferencia",
  card: "Tarjeta",
  mixed: "Mixto",
};

type TicketReceiptDialogProps = {
  sale: PosShiftSale | null;
  justCreated: boolean;
  onClose: () => void;
};

export function TicketReceiptDialog({
  sale,
  justCreated,
  onClose,
}: TicketReceiptDialogProps) {
  return (
    <Dialog
      open={Boolean(sale)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-xs">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {justCreated && <CheckCircle2 className="size-5 text-success" />}
            {justCreated ? "¡Venta registrada!" : `Ticket ${sale?.ticketCode}`}
          </DialogTitle>
          <DialogDescription>
            {justCreated
              ? "Puedes imprimir el ticket opcional (58mm) o iniciar la siguiente venta."
              : "Vista previa para ticketera térmica de 58mm."}
          </DialogDescription>
        </DialogHeader>

        {sale && (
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
                {formatLimaDateTime(sale.createdAt)}
              </p>
            </div>

            <div className="flex justify-between py-2 text-[10px] text-muted-foreground">
              <span>Ticket: {sale.ticketCode}</span>
              <span>{PAYMENT_LABELS[sale.paymentMethod] ?? sale.paymentMethod}</span>
            </div>

            <div className="border-y border-dashed border-border py-2">
              {sale.items.map((item, idx) => (
                <div
                  key={`${item.productId}-${idx}`}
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
              {sale.discount > 0 && (
                <>
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatPEN(sale.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>Descuento</span>
                    <span className="tabular-nums">-{formatPEN(sale.discount)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-xs font-bold">
                <span>TOTAL</span>
                <span className="tabular-nums">{formatPEN(sale.total)}</span>
              </div>

              {sale.payments.length > 1 && (
                <div className="mt-1 border-t border-dashed border-border pt-1 text-[10px] text-muted-foreground">
                  {sale.payments.map((p, idx) => (
                    <div key={`${p.method}-${idx}`} className="flex justify-between">
                      <span>{PAYMENT_LABELS[p.method] ?? p.method}</span>
                      <span className="tabular-nums">{formatPEN(p.amount)}</span>
                    </div>
                  ))}
                </div>
              )}

              {sale.cashReceived !== null && (
                <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
                  <span>Recibido</span>
                  <span className="tabular-nums">{formatPEN(sale.cashReceived)}</span>
                </div>
              )}
              {sale.changeGiven !== null && (
                <div className="flex justify-between text-xs font-semibold text-foreground">
                  <span>Vuelto</span>
                  <span className="tabular-nums">{formatPEN(sale.changeGiven)}</span>
                </div>
              )}
            </div>

            {sale.status === "voided" && (
              <p className="mt-2 rounded border border-destructive/30 bg-destructive/10 px-2 py-1 text-center text-[10px] font-bold text-destructive">
                VENTA ANULADA
              </p>
            )}

            <p className="mt-3 text-center text-[10px] text-muted-foreground">
              Atendido por: {sale.cashierName}
              <br />
              ¡Gracias por su compra!
            </p>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {justCreated ? "Nueva venta" : "Cerrar"}
          </Button>
          <Button type="button" onClick={() => window.print()}>
            <Printer className="size-4" />
            Imprimir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
