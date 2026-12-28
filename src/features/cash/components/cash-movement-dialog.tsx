"use client";

import { useState } from "react";
import { cn } from "cn";
import { ArrowDownLeft, ArrowUpRight, Loader2 } from "lucide-react";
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
import type {
  CreateCashMovementInput,
  ManualCashCategory,
} from "../schemas/cash.schema";

const EXPENSE_CATEGORIES: { value: ManualCashCategory; label: string }[] = [
  { value: "supplier_payment", label: "Pago a proveedor / mayorista" },
  { value: "operating_expense", label: "Gasto del local (hojas, bolsas, pasaje)" },
  { value: "owner_withdrawal", label: "Retiro personal / dueño" },
  { value: "other", label: "Otro egreso" },
];

const INCOME_CATEGORIES: { value: ManualCashCategory; label: string }[] = [
  { value: "opening_addition", label: "Reposición de sencillo" },
  { value: "other", label: "Otro ingreso en efectivo" },
];

type CashMovementDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialType: "income" | "expense";
  availableCash: number;
  onSubmit: (input: CreateCashMovementInput) => Promise<boolean>;
};

function CashMovementForm({
  initialType,
  availableCash,
  onSubmit,
  onClose,
}: {
  initialType: "income" | "expense";
  availableCash: number;
  onSubmit: (input: CreateCashMovementInput) => Promise<boolean>;
  onClose: () => void;
}) {
  const [type, setType] = useState<"income" | "expense">(initialType);
  const [category, setCategory] = useState<ManualCashCategory>(
    initialType === "income" ? "opening_addition" : "operating_expense"
  );
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (nextType: "income" | "expense") => {
    setType(nextType);
    setCategory(nextType === "income" ? "opening_addition" : "operating_expense");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedAmount = Number.parseFloat(amount);

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Ingresa un monto mayor a S/ 0.00.");
      return;
    }
    if (type === "expense" && parsedAmount > availableCash) {
      setError(
        `No hay suficiente efectivo en caja (disponible: ${formatPEN(availableCash)}).`
      );
      return;
    }
    if (description.trim().length < 3) {
      setError("Describe brevemente el motivo (mín. 3 caracteres).");
      return;
    }

    setSaving(true);
    try {
      const ok = await onSubmit({
        type,
        category,
        amount: parsedAmount,
        description: description.trim(),
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 rounded-lg border border-border bg-muted/50 p-0.5">
        <button
          type="button"
          onClick={() => handleTypeChange("expense")}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors",
            type === "expense"
              ? "bg-background text-destructive shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <ArrowUpRight className="size-3.5" />
          Egreso (Salida)
        </button>
        <button
          type="button"
          onClick={() => handleTypeChange("income")}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors",
            type === "income"
              ? "bg-background text-success shadow-xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <ArrowDownLeft className="size-3.5" />
          Ingreso (Entrada)
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="mov-category" className="text-xs font-medium text-foreground">
          Categoría
        </label>
        <select
          id="mov-category"
          value={category}
          onChange={(e) => setCategory(e.target.value as ManualCashCategory)}
          disabled={saving}
          className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {categories.map((cat) => (
            <option key={cat.value} value={cat.value}>
              {cat.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="mov-amount" className="text-xs font-medium text-foreground">
            Monto (S/)
          </label>
          {type === "expense" && (
            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
              Disponible: {formatPEN(availableCash)}
            </span>
          )}
        </div>
        <Input
          id="mov-amount"
          type="number"
          step="0.01"
          min="0.01"
          autoFocus
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
          className="font-mono text-base font-semibold tabular-nums"
          disabled={saving}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="mov-desc" className="text-xs font-medium text-foreground">
          Descripción / Motivo
        </label>
        <Textarea
          id="mov-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={
            type === "expense"
              ? "Ej. Pago al proveedor de gaseosas"
              : "Ej. Sencillo adicional dejado por dueño"
          }
          rows={2}
          disabled={saving}
        />
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        <Button
          type="submit"
          variant={type === "expense" ? "destructive" : "default"}
          disabled={saving}
        >
          {saving && <Loader2 className="animate-spin" />}
          {type === "expense" ? "Registrar egreso" : "Registrar ingreso"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CashMovementDialog({
  open,
  onOpenChange,
  initialType,
  availableCash,
  onSubmit,
}: CashMovementDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Movimiento de caja chica</DialogTitle>
          <DialogDescription>
            Registra salidas de efectivo o ingresos extra fuera de las ventas.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CashMovementForm
            key={`mov-${initialType}-${open}`}
            initialType={initialType}
            availableCash={availableCash}
            onSubmit={onSubmit}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
