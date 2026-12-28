"use client";

import { useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { Loader2, ScanBarcode, Zap } from "lucide-react";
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
import {
  createProductSchema,
  type CreateProductInput,
  type UpdateProductInput,
} from "../schemas/product.schema";
import type { CatalogCategory, CatalogProduct } from "../services/products.service";

const UNIT_SUGGESTIONS = [
  "unidad",
  "hoja",
  "paquete",
  "caja",
  "blister",
  "docena",
  "botella",
  "sobre",
];

type ProductFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: CatalogCategory[];
  editingProduct: CatalogProduct | null;
  prefillBarcode?: string;
  onCreate: (input: CreateProductInput) => Promise<boolean>;
  onUpdate: (input: UpdateProductInput) => Promise<boolean>;
};

function ProductFormBody({
  categories,
  editingProduct,
  prefillBarcode,
  onCreate,
  onUpdate,
  onClose,
}: {
  categories: CatalogCategory[];
  editingProduct: CatalogProduct | null;
  prefillBarcode?: string;
  onCreate: (input: CreateProductInput) => Promise<boolean>;
  onUpdate: (input: UpdateProductInput) => Promise<boolean>;
  onClose: () => void;
}) {
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const isEditing = Boolean(editingProduct);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateProductInput>({
    resolver: zodResolver(createProductSchema),
    defaultValues: editingProduct
      ? {
          name: editingProduct.name,
          categoryId: editingProduct.categoryId ?? "",
          sku: editingProduct.sku,
          barcode: editingProduct.barcode ?? "",
          type: editingProduct.type,
          unitLabel: editingProduct.unitLabel,
          costPrice: editingProduct.costPrice ?? 0,
          salePrice: editingProduct.salePrice,
          stock: editingProduct.stock,
          minStock: editingProduct.minStock,
          isQuickAccess: editingProduct.isQuickAccess,
        }
      : {
          name: "",
          categoryId: categories[0]?.id ?? "",
          sku: "",
          barcode: prefillBarcode ?? "",
          type: "product",
          unitLabel: "unidad",
          costPrice: 0,
          salePrice: 0,
          stock: 0,
          minStock: 5,
          isQuickAccess: false,
        },
  });

  const watchedType = useWatch({ control, name: "type" });
  const watchedCost = useWatch({ control, name: "costPrice" });
  const watchedSale = useWatch({ control, name: "salePrice" });
  const watchedStock = useWatch({ control, name: "stock" });

  const safeCost = Number.isFinite(watchedCost) ? watchedCost : 0;
  const safeSale = Number.isFinite(watchedSale) ? watchedSale : 0;
  const profitUnit = safeSale - safeCost;
  const marginPct = safeSale > 0 ? (profitUnit / safeSale) * 100 : 0;
  const stockChanged =
    editingProduct &&
    watchedType === "product" &&
    Number.isFinite(watchedStock) &&
    watchedStock !== editingProduct.stock;

  const { ref: nameRegisterRef, ...nameRegisterProps } = register("name");

  const onSubmit = async (values: CreateProductInput) => {
    const ok = editingProduct
      ? await onUpdate({
          id: editingProduct.id,
          ...values,
          stockAdjustmentReason: adjustmentReason,
        })
      : await onCreate(values);

    if (ok) onClose();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      {/* Tipo y Código de barras */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="prod-type" className="text-xs font-medium text-foreground">
            Tipo de ítem
          </label>
          <select
            id="prod-type"
            disabled={isSubmitting}
            className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            {...register("type")}
          >
            <option value="product">Producto físico (controla stock)</option>
            <option value="service">Servicio (copias, impresiones)</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="prod-barcode"
            className="flex items-center gap-1.5 text-xs font-medium text-foreground"
          >
            <ScanBarcode className="size-3.5 text-muted-foreground" />
            Código de barras (opcional)
          </label>
          <Input
            id="prod-barcode"
            placeholder="Escanea o escribe el código"
            className="font-mono text-xs"
            disabled={isSubmitting}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                nameInputRef.current?.focus();
              }
            }}
            {...register("barcode")}
          />
          {errors.barcode && (
            <p className="text-xs text-destructive">{errors.barcode.message}</p>
          )}
        </div>
      </div>

      {/* Nombre */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="prod-name" className="text-xs font-medium text-foreground">
          Nombre del producto o servicio
        </label>
        <Input
          id="prod-name"
          placeholder="Ej. Cuaderno Stanford A4 cuadriculado"
          disabled={isSubmitting}
          {...nameRegisterProps}
          ref={(el) => {
            nameRegisterRef(el);
            nameInputRef.current = el;
          }}
        />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>

      {/* Categoría, SKU y Unidad */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5 sm:col-span-1">
          <label htmlFor="prod-category" className="text-xs font-medium text-foreground">
            Categoría
          </label>
          <select
            id="prod-category"
            disabled={isSubmitting}
            className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            {...register("categoryId")}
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
          <label htmlFor="prod-sku" className="text-xs font-medium text-foreground">
            SKU interno
          </label>
          <Input
            id="prod-sku"
            placeholder="Auto: JEL-0001"
            className="font-mono text-xs uppercase"
            disabled={isSubmitting}
            {...register("sku")}
          />
          {errors.sku && <p className="text-xs text-destructive">{errors.sku.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="prod-unit" className="text-xs font-medium text-foreground">
            Unidad de venta
          </label>
          <Input
            id="prod-unit"
            list="jelam-unit-options"
            placeholder="unidad"
            disabled={isSubmitting}
            {...register("unitLabel")}
          />
          <datalist id="jelam-unit-options">
            {UNIT_SUGGESTIONS.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
          {errors.unitLabel && (
            <p className="text-xs text-destructive">{errors.unitLabel.message}</p>
          )}
        </div>
      </div>

      {/* Costo, Precio de venta y Margen en vivo */}
      <div className="rounded-lg border border-border bg-muted/35 p-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-cost" className="text-xs font-medium text-foreground">
              Precio de compra / costo (S/)
            </label>
            <Input
              id="prod-cost"
              type="number"
              step="0.01"
              min="0"
              className="font-mono tabular-nums"
              disabled={isSubmitting}
              {...register("costPrice", { valueAsNumber: true })}
            />
            {errors.costPrice && (
              <p className="text-xs text-destructive">{errors.costPrice.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-sale" className="text-xs font-medium text-foreground">
              Precio de venta al público (S/)
            </label>
            <Input
              id="prod-sale"
              type="number"
              step="0.01"
              min="0"
              className="font-mono tabular-nums"
              disabled={isSubmitting}
              {...register("salePrice", { valueAsNumber: true })}
            />
            {errors.salePrice && (
              <p className="text-xs text-destructive">{errors.salePrice.message}</p>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
          <span className="text-muted-foreground">Ganancia estimada por unidad:</span>
          <div className="flex items-center gap-2">
            <span className="font-mono font-semibold text-foreground tabular-nums">
              {formatPEN(profitUnit)}
            </span>
            <Badge
              variant="outline"
              className={cn(
                "font-mono text-[11px] tabular-nums",
                safeSale <= 0 && "bg-muted text-muted-foreground",
                safeSale > 0 && profitUnit < 0 && "border-destructive/25 bg-destructive/12 text-destructive",
                safeSale > 0 && profitUnit === 0 && "border-warning/25 bg-warning/15 text-warning",
                safeSale > 0 && profitUnit > 0 && "border-success/25 bg-success/12 text-success"
              )}
            >
              {safeSale > 0 ? `${marginPct.toFixed(1)}% margen` : "Define precio"}
            </Badge>
          </div>
        </div>
      </div>

      {/* Stock (solo productos físicos) */}
      {watchedType === "product" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-stock" className="text-xs font-medium text-foreground">
              {isEditing ? "Stock actual" : "Stock inicial"}
            </label>
            <Input
              id="prod-stock"
              type="number"
              step="1"
              min="0"
              className="font-mono tabular-nums"
              disabled={isSubmitting}
              {...register("stock", { valueAsNumber: true })}
            />
            {errors.stock && (
              <p className="text-xs text-destructive">{errors.stock.message}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="prod-min-stock" className="text-xs font-medium text-foreground">
              Stock mínimo (alerta reposición)
            </label>
            <Input
              id="prod-min-stock"
              type="number"
              step="1"
              min="0"
              className="font-mono tabular-nums"
              disabled={isSubmitting}
              {...register("minStock", { valueAsNumber: true })}
            />
            {errors.minStock && (
              <p className="text-xs text-destructive">{errors.minStock.message}</p>
            )}
          </div>

          {stockChanged && (
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="prod-reason" className="text-xs font-medium text-foreground">
                Motivo del ajuste de stock (opcional)
              </label>
              <Input
                id="prod-reason"
                value={adjustmentReason}
                onChange={(e) => setAdjustmentReason(e.target.value)}
                placeholder="Ej. Conteo físico o mercadería dañada"
                disabled={isSubmitting}
              />
            </div>
          )}
        </div>
      )}

      {/* Acceso rápido POS */}
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5 text-sm">
        <span className="flex items-center gap-2">
          <Zap className="size-4 text-primary" />
          <span>
            <span className="block text-xs font-medium text-foreground">
              Acceso rápido en Punto de Venta
            </span>
            <span className="block text-[11px] text-muted-foreground">
              Ideal para copias, afiches o golosinas sueltas sin código de barras.
            </span>
          </span>
        </span>
        <input
          type="checkbox"
          className="size-4 rounded border-input accent-primary"
          disabled={isSubmitting}
          {...register("isQuickAccess")}
        />
      </label>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {isEditing ? "Guardar cambios" : "Registrar producto"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ProductFormDialog({
  open,
  onOpenChange,
  categories,
  editingProduct,
  prefillBarcode,
  onCreate,
  onUpdate,
}: ProductFormDialogProps) {
  const formKey = editingProduct
    ? `edit-${editingProduct.id}-${open}`
    : `new-${prefillBarcode ?? ""}-${open}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {editingProduct ? "Editar producto o servicio" : "Nuevo producto o servicio"}
          </DialogTitle>
          <DialogDescription>
            {editingProduct
              ? `Actualiza precios, código o stock de ${editingProduct.sku}.`
              : "Puedes escanear el código de barras o dejar el SKU vacío para generarlo automáticamente."}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <ProductFormBody
            key={formKey}
            categories={categories}
            editingProduct={editingProduct}
            prefillBarcode={prefillBarcode}
            onCreate={onCreate}
            onUpdate={onUpdate}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
