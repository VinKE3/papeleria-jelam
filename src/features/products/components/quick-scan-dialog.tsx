"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Loader2, ScanBarcode } from "lucide-react";
import { cn } from "cn";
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
import { formatPEN } from "@/lib/format";
import type { CreateProductInput } from "../schemas/product.schema";
import type { CatalogCategory } from "../services/products.service";

type QuickScanDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: CatalogCategory[];
  onCreate: (input: CreateProductInput) => Promise<boolean>;
};

type AddedEntry = {
  barcode: string;
  name: string;
  salePrice: number;
  stock: number;
};

export function QuickScanDialog({
  open,
  onOpenChange,
  categories,
  onCreate,
}: QuickScanDialogProps) {
  const barcodeRef = useRef<HTMLInputElement | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);

  const [barcode, setBarcode] = useState("");
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [unitLabel, setUnitLabel] = useState("unidad");
  const [costPrice, setCostPrice] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [stock, setStock] = useState("1");
  const [minStock, setMinStock] = useState("5");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addedList, setAddedList] = useState<AddedEntry[]>([]);

  const costNum = Number.parseFloat(costPrice) || 0;
  const saleNum = Number.parseFloat(salePrice) || 0;
  const marginPct = saleNum > 0 ? ((saleNum - costNum) / saleNum) * 100 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Escribe el nombre del producto.");
      nameRef.current?.focus();
      return;
    }

    const parsedCost = Number.parseFloat(costPrice || "0");
    const parsedSale = Number.parseFloat(salePrice || "0");
    const parsedStock = Number.parseInt(stock || "0", 10);
    const parsedMinStock = Number.parseInt(minStock || "5", 10);

    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      setError("Costo inválido.");
      return;
    }
    if (!Number.isFinite(parsedSale) || parsedSale < 0) {
      setError("Precio de venta inválido.");
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setError("Stock debe ser un entero mayor o igual a 0.");
      return;
    }

    setSaving(true);
    try {
      const ok = await onCreate({
        name: name.trim(),
        categoryId,
        sku: "",
        barcode: barcode.trim(),
        type: "product",
        unitLabel: unitLabel.trim() || "unidad",
        costPrice: parsedCost,
        salePrice: parsedSale,
        stock: parsedStock,
        minStock: Number.isInteger(parsedMinStock) && parsedMinStock >= 0 ? parsedMinStock : 5,
        isQuickAccess: false,
      });

      if (ok) {
        setAddedList((prev) => [
          {
            barcode: barcode.trim() || "Sin código",
            name: name.trim(),
            salePrice: parsedSale,
            stock: parsedStock,
          },
          ...prev.slice(0, 4),
        ]);
        // Conserva categoría y unidad para cargar lotes rápido
        setBarcode("");
        setName("");
        setCostPrice("");
        setSalePrice("");
        setStock("1");
        requestAnimationFrame(() => barcodeRef.current?.focus());
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanBarcode className="size-5 text-primary" />
            Alta rápida con escáner
          </DialogTitle>
          <DialogDescription>
            Escanea el código, completa nombre/precios y pulsa Guardar para pasar al
            siguiente producto automáticamente.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="qs-barcode" className="text-xs font-medium text-foreground">
              1. Escanea el código de barras
            </label>
            <Input
              id="qs-barcode"
              ref={barcodeRef}
              autoFocus
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  nameRef.current?.focus();
                }
              }}
              placeholder="Apunta el escáner aquí..."
              className="font-mono"
              disabled={saving}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="qs-name" className="text-xs font-medium text-foreground">
              2. Nombre del producto
            </label>
            <Input
              id="qs-name"
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Galleta Casino menta 43g"
              disabled={saving}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="qs-category" className="text-xs font-medium text-foreground">
                Categoría (se mantiene)
              </label>
              <select
                id="qs-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={saving}
                className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <option value="">Sin categoría</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="qs-unit" className="text-xs font-medium text-foreground">
                Unidad (se mantiene)
              </label>
              <Input
                id="qs-unit"
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                placeholder="unidad"
                disabled={saving}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="qs-cost" className="text-xs font-medium text-foreground">
                Costo (S/)
              </label>
              <Input
                id="qs-cost"
                type="number"
                step="0.01"
                min="0"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="0.00"
                className="font-mono tabular-nums"
                disabled={saving}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="qs-sale" className="text-xs font-medium text-foreground">
                Venta (S/)
              </label>
              <Input
                id="qs-sale"
                type="number"
                step="0.01"
                min="0"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="0.00"
                className="font-mono tabular-nums"
                disabled={saving}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="qs-stock" className="text-xs font-medium text-foreground">
                Stock
              </label>
              <Input
                id="qs-stock"
                type="number"
                step="1"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="font-mono tabular-nums"
                disabled={saving}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="qs-min" className="text-xs font-medium text-foreground">
                Mínimo
              </label>
              <Input
                id="qs-min"
                type="number"
                step="1"
                min="0"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="font-mono tabular-nums"
                disabled={saving}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
            <span className="text-muted-foreground">Margen por unidad:</span>
            <Badge
              variant="outline"
              className={cn(
                "font-mono text-[11px] tabular-nums",
                saleNum <= 0 && "bg-muted text-muted-foreground",
                saleNum > 0 && saleNum < costNum && "border-destructive/25 bg-destructive/12 text-destructive",
                saleNum > 0 && saleNum >= costNum && "border-success/25 bg-success/12 text-success"
              )}
            >
              {saleNum > 0
                ? `${formatPEN(saleNum - costNum)} (${marginPct.toFixed(1)}%)`
                : "Sin precio"}
            </Badge>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          {addedList.length > 0 && (
            <div className="rounded-lg border border-border bg-background p-2.5">
              <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-success">
                <CheckCircle2 className="size-3.5" />
                Últimos guardados en esta sesión ({addedList.length})
              </p>
              <ul className="flex flex-col gap-1 text-xs">
                {addedList.map((item, idx) => (
                  <li
                    key={`${item.barcode}-${idx}`}
                    className="flex items-center justify-between gap-2 text-muted-foreground"
                  >
                    <span className="truncate">
                      <span className="font-mono text-[10px]">{item.barcode}</span> ·{" "}
                      <span className="text-foreground">{item.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums">
                      {formatPEN(item.salePrice)} ({item.stock})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Terminar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              Guardar y seguir escaneando
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
