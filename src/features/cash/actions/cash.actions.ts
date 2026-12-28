"use server";

import { revalidatePath } from "next/cache";
import { executeGuardedAction } from "@/lib/security/action-guard";
import {
  closeCashRegisterSchema,
  createCashMovementSchema,
  deleteCashMovementSchema,
  openCashRegisterSchema,
} from "../schemas/cash.schema";
import {
  addCashMovement,
  closeCashRegister,
  deleteCashMovement,
  openCashRegister,
} from "../services/cash.service";

function revalidateCashPaths() {
  revalidatePath("/dashboard/caja");
  revalidatePath("/dashboard", "layout");
}

export async function openCashRegisterAction(rawData: unknown) {
  return executeGuardedAction({
    schema: openCashRegisterSchema,
    requiredRole: "user",
    rawData,
    action: async (data, ctx) => {
      const created = await openCashRegister(data, ctx.userId);
      revalidateCashPaths();
      return created;
    },
  });
}

export async function addCashMovementAction(rawData: unknown) {
  return executeGuardedAction({
    schema: createCashMovementSchema,
    requiredRole: "user",
    rawData,
    action: async (data, ctx) => {
      const created = await addCashMovement(data, ctx.userId);
      revalidateCashPaths();
      return created;
    },
  });
}

export async function deleteCashMovementAction(rawData: unknown) {
  return executeGuardedAction({
    schema: deleteCashMovementSchema,
    requiredRole: "admin",
    rawData,
    action: async (data) => {
      const deleted = await deleteCashMovement(data.movementId);
      revalidateCashPaths();
      return deleted;
    },
  });
}

export async function closeCashRegisterAction(rawData: unknown) {
  return executeGuardedAction({
    schema: closeCashRegisterSchema,
    requiredRole: "user",
    rawData,
    action: async (data, ctx) => {
      const closed = await closeCashRegister(data, ctx.userId);
      revalidateCashPaths();
      return closed;
    },
  });
}
