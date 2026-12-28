"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2, Truck, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import { formatPEN } from "@/lib/format";
import type { CreatePurchaseInput } from "../schemas/purchase.schema";
import type { PurchaseProductOption } from "../services/purchases.service";

type DraftLine = {
  id: string;
  productId: string;
  productName: string;
  unitLabel: string;
  quantityUnits: number;
  lineTotal: number;
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function PurchaseFormBody({
  products,
  activeRegister,
  prefillProductId,
  onSubmit,
  onClose,
}: {
  products: PurchaseProductOption[];
  activeRegister: { id: string; expectedCash: number } | null;
  prefillProductId: string | null;
  onSubmit: (input: CreatePurchaseInput) => Promise<boolean>;
  onClose: () => void;
}) {
  const defaultProduct =
    products.find((p) => p.id === prefillProductId)?.id ?? products[0]?.id ?? "";

  const [supplierName, setSupplierName] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [paidFromCashRegister, setPaidFromCashRegister] = useState(false);
  const [notes, setNotes] = useState("");

  // Builder para agregar línea (conversor paquetes × und/paquete = unidades)
  const [selectedProductId, setSelectedProductId] = useState(defaultProduct);
  const [packs, setPacks] = useState("1");
  const [unitsPerPack, setUnitsPerPack] = useState("1");
  const [lineCost, setLineCost] = useState("");

  const [lines, setLines] = useState<DraftLine[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedProduct = products.find((p) => p.id === selectedProductId);
  const parsedPacks = Math.max(0, Number.parseInt(packs || "0", 10) || 0);
  const parsedUnitsPerPack = Math.max(0, Number.parseInt(unitsPerPack || "0", 10) || 0);
  const computedUnits = parsedPacks * parsedUnitsPerPack;
  const parsedLineCost = Number.parseFloat(lineCost || "0");
  const previewUnitCost =
    computedUnits > 0 && Number.isFinite(parsedLineCost) && parsedLineCost > 0
      ? parsedLineCost / computedUnits
      : 0;

  const totalAmount = round2(lines.reduce((acc, l) => acc + l.lineTotal, 0));

  const handleAddLine = () => {
    setError(null);
    if (!selectedProduct) {
      setError("Selecciona un producto físico.");
      return;
    }
    if (computedUnits < 1) {
      setError("Las unidades totales deben ser al menos 1.");
      return;
    }
    if (!Number.isFinite(parsedLineCost) || parsedLineCost <= 0) {
      setError("Ingresa el costo total pagado por este ítem.");
      return;
    }

    setLines((prev) => [
      ...prev,
      {
        id: `dl-${Date.now()}-${prev.length}`,
        productId: selectedProduct.id,
        productName: selectedProduct.name,
        unitLabel: selectedProduct.unitLabel,
        quantityUnits: computedUnits,
        lineTotal: round2(parsedLineCost),
      },
    ]);
    setPacks("1");
    setUnitsPerPack("1");
    setLineCost("");
  };

  const handleRemoveLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (supplierName.trim().length < 2) {
      setError("Indica el nombre del proveedor o mayorista.");
      return;
    }
    if (lines.length === 0) {
      setError("Agrega al menos un producto a la compra.");
      return;
    }
    if (paidFromCashRegister) {
      if (!activeRegister) {
        setError("Debes abrir la Caja Chica para pagar desde caja.");
        return;
      }
      if (totalAmount > activeRegister.expectedCash) {
        setError(
          `El total (${formatPEN(totalAmount)}) supera el efectivo disponible en caja (${formatPEN(activeRegister.expectedCash)}).`
        );
        return;
      }
    }

    setSaving(true);
    try {
      const ok = await onSubmit({
        supplierName: supplierName.trim(),
        documentNumber: documentNumber.trim(),
        paidFromCashRegister,
        notes: notes.trim(),
        items: lines.map((l) => ({
          productId: l.productId,
          quantityUnits: l.quantityUnits,
          lineTotal: l.lineTotal,
        })),
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="pur-supplier" className="text-xs font-medium text-foreground">
            Proveedor / Mayorista
          </label>
          <Input
            id="pur-supplier"
            value={supplierName}
            onChange={(e) => setSupplierName(e.target.value)}
            placeholder="Ej. Distribuidora Centro Lima"
            autoFocus
            disabled={saving}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="pur-doc" className="text-xs font-medium text-foreground">
            N° boleta / factura (opcional)
          </label>
          <Input
            id="pur-doc"
            value={documentNumber}
            onChange={(e) => setDocumentNumber(e.target.value)}
            placeholder="Ej. B001-00425"
            className="font-mono text-xs"
            disabled={saving}
          />
        </div>
      </div>

      {/* Constructor de línea con conversor paquete → unidades */}
      <div className="rounded-lg border border-border bg-muted/35 p-3">
        <p className="mb-2.5 text-xs font-semibold text-foreground">
          Agregar mercadería (con conversor de cajas/paquetes a unidades)
        </p>

        <div className="flex flex-col gap-2.5">
          <select
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            aria-label="Seleccionar producto"
            disabled={saving}
            className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {products.length === 0 ? (
              <option value="">No hay productos físicos registrados</option>
            ) : (
              products.map((prod) => (
                <option key={prod.id} value={prod.id}>
                  {prod.name} ({prod.sku}) — Stock: {prod.stock}
                </option>
              ))
            )}
          </select>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="pur-packs" className="text-[11px] text-muted-foreground">
                Paquetes / Cajas
              </label>
              <Input
                id="pur-packs"
                type="number"
                min="1"
                step="1"
                value={packs}
                onChange={(e) => setPacks(e.target.value)}
                className="h-8 bg-background font-mono text-xs tabular-nums"
                disabled={saving}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="pur-upp" className="text-[11px] text-muted-foreground">
                Und. por paquete
              </label>
              <Input
                id="pur-upp"
                type="number"
                min="1"
                step="1"
                value={unitsPerPack}
                onChange={(e) => setUnitsPerPack(e.target.value)}
                className="h-8 bg-background font-mono text-xs tabular-nums"
                disabled={saving}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="pur-cost" className="text-[11px] text-muted-foreground">
                Costo total (S/)
              </label>
              <Input
                id="pur-cost"
                type="number"
                min="0.01"
                step="0.01"
                value={lineCost}
                onChange={(e) => setLineCost(e.target.value)}
                placeholder="0.00"
                className="h-8 bg-background font-mono text-xs tabular-nums"
                disabled={saving}
              />
            </div>

            <div className="flex items-end">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={handleAddLine}
                disabled={saving || products.length === 0}
              >
                <Plus className="size-3.5" />
                Agregar
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>
              Total a sumar:{" "}
              <strong className="font-mono text-foreground">{computedUnits}</strong>{" "}
              {selectedProduct?.unitLabel ?? "und."}
            </span>
            <span>
              Costo unitario resultante:{" "}
              <strong className="font-mono text-foreground">
                S/ {previewUnitCost.toFixed(4)}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Líneas agregadas */}
      <div className="max-h-44 overflow-y-auto rounded-lg border border-border">
        {lines.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            Aún no agregaste productos a esta compra.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {lines.map((line) => (
              <li
                key={line.id}
                className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">
                    {line.productName}
                  </p>
                  <p className="font-mono text-[10px] text-muted-foreground tabular-nums">
                    +{line.quantityUnits} {line.unitLabel} · S/{" "}
                    {(line.lineTotal / line.quantityUnits).toFixed(4)} c/u
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono font-semibold tabular-nums">
                    {formatPEN(line.lineTotal)}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => handleRemoveLine(line.id)}
                    aria-label="Quitar línea"
                  >
                    <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Pago desde caja chica */}
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5">
        <span className="flex items-center gap-2">
          <Wallet className="size-4 text-primary" />
          <span>
            <span className="block text-xs font-medium text-foreground">
              Pagar con efectivo de Caja Chica
            </span>
            <span className="block text-[11px] text-muted-foreground">
              {activeRegister
                ? `Disponible hoy en caja: ${formatPEN(activeRegister.expectedCash)}`
                : "Caja chica cerrada (se registrará como pago externo)"}
            </span>
          </span>
        </span>
        <input
          type="checkbox"
          checked={paidFromCashRegister}
          onChange={(e) => setPaidFromCashRegister(e.target.checked)}
          disabled={saving || !activeRegister}
          className="size-4 rounded border-input accent-primary"
        />
      </label>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="pur-notes" className="text-xs font-medium text-foreground">
          Notas adicionales (opcional)
        </label>
        <Textarea
          id="pur-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ej. Pedido semanal de útiles y golosinas"
          rows={2}
          disabled={saving}
        />
      </div>

      <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2">
        <span className="text-xs font-medium text-muted-foreground">
          TOTAL DE LA COMPRA
        </span>
        <Badge variant="outline" className="font-mono text-sm font-bold tabular-nums">
          {formatPEN(totalAmount)}
        </Badge>
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving || lines.length === 0}>
          {saving ? <Loader2 className="animate-spin" /> : <Truck className="size-4" />}
          Registrar compra
        </Button>
      </DialogFooter>
    </form>
  );
}

export function PurchaseFormDialog({
  open,
  onOpenChange,
  products,
  activeRegister,
  prefillProductId,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: PurchaseProductOption[];
  activeRegister: { id: string; expectedCash: number } | null;
  prefillProductId: string | null;
  onSubmit: (input: CreatePurchaseInput) => Promise<boolean>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Registrar compra a proveedor</DialogTitle>
          <DialogDescription>
            Suma stock automáticamente y recalcula el costo promedio ponderado.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <PurchaseFormBody
            key={`pur-${prefillProductId ?? "none"}-${open}`}
            products={products}
            activeRegister={activeRegister}
            prefillProductId={prefillProductId}
            onSubmit={onSubmit}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
