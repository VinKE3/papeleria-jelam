"use client";

import { useState } from "react";
import { Loader2, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { StockAdjustmentInput } from "../schemas/purchase.schema";
import type { PurchaseProductOption } from "../services/purchases.service";

function StockAdjustmentForm({
  products,
  onSubmit,
  onClose,
}: {
  products: PurchaseProductOption[];
  onSubmit: (input: StockAdjustmentInput) => Promise<boolean>;
  onClose: () => void;
}) {
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [type, setType] = useState<StockAdjustmentInput["type"]>("waste");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selected = products.find((p) => p.id === productId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedQty = Number.parseInt(quantity || "0", 10);

    if (!productId) {
      setError("Selecciona un producto.");
      return;
    }
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      setError("La cantidad debe ser un entero mayor a 0.");
      return;
    }
    if (type !== "adjustment_in" && selected && parsedQty > selected.stock) {
      setError(
        `No puedes descontar ${parsedQty} und. (stock actual: ${selected.stock}).`
      );
      return;
    }
    if (reason.trim().length < 3) {
      setError("Indica brevemente el motivo.");
      return;
    }

    setSaving(true);
    try {
      const ok = await onSubmit({
        productId,
        type,
        quantity: parsedQty,
        reason: reason.trim(),
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="adj-product" className="text-xs font-medium text-foreground">
          Producto físico
        </label>
        <select
          id="adj-product"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          disabled={saving}
          className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {products.length === 0 ? (
            <option value="">No hay productos físicos registrados</option>
          ) : (
            products.map((prod) => (
              <option key={prod.id} value={prod.id}>
                {prod.name} — Stock actual: {prod.stock}
              </option>
            ))
          )}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="adj-type" className="text-xs font-medium text-foreground">
            Tipo de movimiento
          </label>
          <select
            id="adj-type"
            value={type}
            onChange={(e) => setType(e.target.value as StockAdjustmentInput["type"])}
            disabled={saving}
            className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="waste">Merma / Vencido / Roto (-)</option>
            <option value="adjustment_out">Salida por ajuste (-)</option>
            <option value="adjustment_in">Entrada por conteo (+)</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="adj-qty" className="text-xs font-medium text-foreground">
            Cantidad ({selected?.unitLabel ?? "und."})
          </label>
          <Input
            id="adj-qty"
            type="number"
            min="1"
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="font-mono tabular-nums"
            disabled={saving}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="adj-reason" className="text-xs font-medium text-foreground">
          Motivo obligatorio
        </label>
        <Textarea
          id="adj-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ej. Galletas vencidas o juguete roto en mostrador"
          rows={2}
          disabled={saving}
        />
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving || products.length === 0}>
          {saving ? (
            <Loader2 className="animate-spin" />
          ) : (
            <SlidersHorizontal className="size-4" />
          )}
          Aplicar ajuste
        </Button>
      </DialogFooter>
    </form>
  );
}

export function StockAdjustmentDialog({
  open,
  onOpenChange,
  products,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: PurchaseProductOption[];
  onSubmit: (input: StockAdjustmentInput) => Promise<boolean>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar merma o ajuste de stock</DialogTitle>
          <DialogDescription>
            Todo cambio queda trazado automáticamente en el Kardex.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <StockAdjustmentForm
            key={`adj-${open}`}
            products={products}
            onSubmit={onSubmit}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
