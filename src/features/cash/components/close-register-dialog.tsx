"use client";

import { useState } from "react";
import { cn } from "cn";
import { Calculator, ChevronDown, ChevronUp, Loader2, Lock } from "lucide-react";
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
import type { CloseCashRegisterInput } from "../schemas/cash.schema";
import type { ActiveCashRegister } from "../services/cash.service";

const PEN_DENOMINATIONS = [
  { label: "S/ 200", value: 200 },
  { label: "S/ 100", value: 100 },
  { label: "S/ 50", value: 50 },
  { label: "S/ 20", value: 20 },
  { label: "S/ 10", value: 10 },
  { label: "S/ 5", value: 5 },
  { label: "S/ 2", value: 2 },
  { label: "S/ 1", value: 1 },
  { label: "S/ 0.50", value: 0.5 },
  { label: "S/ 0.20", value: 0.2 },
  { label: "S/ 0.10", value: 0.1 },
];

type CloseRegisterDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  register: ActiveCashRegister;
  onSubmit: (input: CloseCashRegisterInput) => Promise<boolean>;
};

function CloseRegisterForm({
  register,
  onSubmit,
  onClose,
}: {
  register: ActiveCashRegister;
  onSubmit: (input: CloseCashRegisterInput) => Promise<boolean>;
  onClose: () => void;
}) {
  const [countedCash, setCountedCash] = useState(register.expectedCash.toFixed(2));
  const [notes, setNotes] = useState("");
  const [showCalc, setShowCalc] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parsedCounted = Number.parseFloat(countedCash);
  const safeCounted = Number.isFinite(parsedCounted) ? parsedCounted : 0;
  const difference = Math.round((safeCounted - register.expectedCash) * 100) / 100;
  const isExact = Math.abs(difference) < 0.005;

  const updateDenomination = (value: number, rawQty: string) => {
    const qty = Math.max(0, Number.parseInt(rawQty || "0", 10) || 0);
    const nextCounts = { ...counts, [String(value)]: qty };
    setCounts(nextCounts);

    let sum = 0;
    for (const denom of PEN_DENOMINATIONS) {
      sum += denom.value * (nextCounts[String(denom.value)] ?? 0);
    }
    setCountedCash((Math.round(sum * 100) / 100).toFixed(2));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!Number.isFinite(parsedCounted) || parsedCounted < 0) {
      setError("Ingresa un efectivo contado válido.");
      return;
    }

    setSaving(true);
    try {
      const ok = await onSubmit({
        cashRegisterId: register.id,
        countedCash: parsedCounted,
        notes: notes.trim(),
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {/* Resumen esperado */}
      <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs">
        <div className="flex justify-between py-0.5 text-muted-foreground">
          <span>Sencillo inicial</span>
          <span className="font-mono tabular-nums">{formatPEN(register.openingAmount)}</span>
        </div>
        <div className="flex justify-between py-0.5 text-muted-foreground">
          <span>Ventas en efectivo</span>
          <span className="font-mono tabular-nums">
            +{formatPEN(register.payments.cash)}
          </span>
        </div>
        <div className="flex justify-between py-0.5 text-muted-foreground">
          <span>Ingresos extra</span>
          <span className="font-mono tabular-nums">
            +{formatPEN(register.manualIncomeTotal)}
          </span>
        </div>
        <div className="flex justify-between py-0.5 text-muted-foreground">
          <span>Egresos del turno</span>
          <span className="font-mono tabular-nums">
            -{formatPEN(register.manualExpenseTotal)}
          </span>
        </div>
        <div className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-semibold text-foreground">
          <span>Efectivo esperado</span>
          <span className="font-mono tabular-nums">{formatPEN(register.expectedCash)}</span>
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
          <span>Cobros digitales (Yape/Plin/Otros)</span>
          <span className="font-mono tabular-nums">
            {formatPEN(register.payments.digitalTotal)}
          </span>
        </div>
      </div>

      {/* Input efectivo contado */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="close-counted" className="text-xs font-medium text-foreground">
            Efectivo físico contado (S/)
          </label>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setShowCalc((prev) => !prev)}
            className="text-xs text-primary"
          >
            <Calculator className="size-3.5" />
            Contar billetes/monedas
            {showCalc ? (
              <ChevronUp className="size-3" />
            ) : (
              <ChevronDown className="size-3" />
            )}
          </Button>
        </div>

        <Input
          id="close-counted"
          type="number"
          step="0.01"
          min="0"
          autoFocus
          value={countedCash}
          onChange={(e) => setCountedCash(e.target.value)}
          className="font-mono text-lg font-semibold tabular-nums"
          disabled={saving}
        />
      </div>

      {/* Calculadora de billetes y monedas del Perú */}
      {showCalc && (
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background p-3 sm:grid-cols-3">
          {PEN_DENOMINATIONS.map((denom) => (
            <div key={denom.value} className="flex items-center justify-between gap-1.5">
              <span className="font-mono text-[11px] text-muted-foreground">
                {denom.label}
              </span>
              <Input
                type="number"
                min="0"
                step="1"
                value={counts[String(denom.value)] ?? ""}
                onChange={(e) => updateDenomination(denom.value, e.target.value)}
                placeholder="0"
                className="h-7 w-16 px-2 text-right font-mono text-xs tabular-nums"
                disabled={saving}
              />
            </div>
          ))}
        </div>
      )}

      {/* Diferencia en vivo */}
      <div className="flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5 text-xs">
        <span className="text-muted-foreground">Resultado del arqueo:</span>
        <Badge
          variant="outline"
          className={cn(
            "font-mono text-xs font-semibold tabular-nums",
            isExact && "border-success/25 bg-success/12 text-success",
            !isExact && difference > 0 && "border-warning/25 bg-warning/15 text-warning",
            !isExact &&
              difference < 0 &&
              "border-destructive/25 bg-destructive/12 text-destructive"
          )}
        >
          {isExact
            ? "Cuadre exacto (S/ 0.00)"
            : difference > 0
              ? `Sobrante +${formatPEN(difference)}`
              : `Faltante -${formatPEN(Math.abs(difference))}`}
        </Badge>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="close-notes" className="text-xs font-medium text-foreground">
          Observaciones del cierre (opcional)
        </label>
        <Textarea
          id="close-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ej. Todo conforme, queda S/ 100.00 para mañana."
          rows={2}
          disabled={saving}
        />
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="animate-spin" /> : <Lock className="size-4" />}
          Confirmar cierre de caja
        </Button>
      </DialogFooter>
    </form>
  );
}

export function CloseRegisterDialog({
  open,
  onOpenChange,
  register,
  onSubmit,
}: CloseRegisterDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cerrar y arquear caja chica</DialogTitle>
          <DialogDescription>
            Compara el efectivo real contado con el esperado del sistema.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CloseRegisterForm
            key={`close-${register.id}-${open}`}
            register={register}
            onSubmit={onSubmit}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
