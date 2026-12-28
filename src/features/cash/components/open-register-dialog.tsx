"use client";

import { useState } from "react";
import { Loader2, Wallet } from "lucide-react";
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
import type { OpenCashRegisterInput } from "../schemas/cash.schema";

const QUICK_AMOUNTS = [50, 100, 150, 200];

type OpenRegisterDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: OpenCashRegisterInput) => Promise<boolean>;
};

function OpenRegisterForm({
  onSubmit,
  onClose,
}: {
  onSubmit: (input: OpenCashRegisterInput) => Promise<boolean>;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState("100");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = Number.parseFloat(amount);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError("Ingresa un monto válido (0 o mayor).");
      return;
    }

    setSaving(true);
    try {
      const ok = await onSubmit({
        openingAmount: parsed,
        notes: notes.trim(),
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="open-amount" className="text-xs font-medium text-foreground">
          Sencillo / Efectivo inicial en caja (S/)
        </label>
        <Input
          id="open-amount"
          type="number"
          step="0.01"
          min="0"
          autoFocus
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="font-mono text-lg font-semibold tabular-nums"
          disabled={saving}
        />
        <div className="flex flex-wrap gap-1.5">
          {QUICK_AMOUNTS.map((val) => (
            <Button
              key={val}
              type="button"
              variant="outline"
              size="xs"
              className="font-mono tabular-nums"
              onClick={() => setAmount(String(val))}
              disabled={saving}
            >
              S/ {val}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="open-notes" className="text-xs font-medium text-foreground">
          Nota de apertura (opcional)
        </label>
        <Textarea
          id="open-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ej. Sencillo en monedas de S/ 1 y S/ 0.50"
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
          {saving ? <Loader2 className="animate-spin" /> : <Wallet className="size-4" />}
          Abrir caja chica
        </Button>
      </DialogFooter>
    </form>
  );
}

export function OpenRegisterDialog({
  open,
  onOpenChange,
  onSubmit,
}: OpenRegisterDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Abrir caja chica del día</DialogTitle>
          <DialogDescription>
            Indica con cuánto efectivo en sencillo inicia hoy Papelería JELAM.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <OpenRegisterForm
            key={`open-${open}`}
            onSubmit={onSubmit}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
