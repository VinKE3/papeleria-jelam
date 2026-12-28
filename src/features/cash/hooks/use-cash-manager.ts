"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatPEN } from "@/lib/format";
import {
  addCashMovementAction,
  closeCashRegisterAction,
  deleteCashMovementAction,
  openCashRegisterAction,
} from "../actions/cash.actions";
import type {
  CloseCashRegisterInput,
  CreateCashMovementInput,
  OpenCashRegisterInput,
} from "../schemas/cash.schema";

export function useCashManager() {
  const router = useRouter();
  const [openDialogOpen, setOpenDialogOpen] = useState(false);
  const [movementDialogOpen, setMovementDialogOpen] = useState(false);
  const [movementInitialType, setMovementInitialType] = useState<"income" | "expense">(
    "expense"
  );
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [busyMovementId, setBusyMovementId] = useState<string | null>(null);

  const openMovementDialog = (type: "income" | "expense") => {
    setMovementInitialType(type);
    setMovementDialogOpen(true);
  };

  const handleOpenRegister = async (input: OpenCashRegisterInput): Promise<boolean> => {
    const result = await openCashRegisterAction(input);
    if (!result.success) {
      toast.error(result.error);
      return false;
    }
    toast.success(`Caja chica abierta con ${formatPEN(result.data.openingAmount)}.`);
    setOpenDialogOpen(false);
    router.refresh();
    return true;
  };

  const handleAddMovement = async (input: CreateCashMovementInput): Promise<boolean> => {
    const result = await addCashMovementAction(input);
    if (!result.success) {
      toast.error(result.error);
      return false;
    }
    toast.success(
      input.type === "income"
        ? `Ingreso registrado: +${formatPEN(result.data.amount)}`
        : `Egreso registrado: -${formatPEN(result.data.amount)}`
    );
    setMovementDialogOpen(false);
    router.refresh();
    return true;
  };

  const handleDeleteMovement = async (movementId: string) => {
    setBusyMovementId(movementId);
    try {
      const result = await deleteCashMovementAction({ movementId });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Movimiento eliminado de la caja abierta.");
      router.refresh();
    } finally {
      setBusyMovementId(null);
    }
  };

  const handleCloseRegister = async (
    input: CloseCashRegisterInput
  ): Promise<boolean> => {
    const result = await closeCashRegisterAction(input);
    if (!result.success) {
      toast.error(result.error);
      return false;
    }
    const diff = result.data.difference;
    if (Math.abs(diff) < 0.005) {
      toast.success("Caja cerrada con cuadre exacto.");
    } else if (diff > 0) {
      toast.success(`Caja cerrada con sobrante de ${formatPEN(diff)}.`);
    } else {
      toast.warning(`Caja cerrada con faltante de ${formatPEN(Math.abs(diff))}.`);
    }
    setCloseDialogOpen(false);
    router.refresh();
    return true;
  };

  return {
    openDialogOpen,
    setOpenDialogOpen,
    movementDialogOpen,
    setMovementDialogOpen,
    movementInitialType,
    openMovementDialog,
    closeDialogOpen,
    setCloseDialogOpen,
    busyMovementId,
    handleOpenRegister,
    handleAddMovement,
    handleDeleteMovement,
    handleCloseRegister,
  };
}
