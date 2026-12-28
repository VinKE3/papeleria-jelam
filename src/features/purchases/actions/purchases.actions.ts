"use server";

import { revalidatePath } from "next/cache";
import { executeGuardedAction } from "@/lib/security/action-guard";
import {
  createPurchaseSchema,
  stockAdjustmentSchema,
} from "../schemas/purchase.schema";
import {
  createPurchase,
  createStockAdjustment,
} from "../services/purchases.service";

function revalidateInventoryPaths() {
  revalidatePath("/dashboard/compras");
  revalidatePath("/dashboard/productos");
  revalidatePath("/dashboard/caja");
  revalidatePath("/dashboard/pos");
  revalidatePath("/dashboard", "layout");
}

export async function createPurchaseAction(rawData: unknown) {
  return executeGuardedAction({
    schema: createPurchaseSchema,
    requiredRole: "admin",
    rawData,
    action: async (data, ctx) => {
      const created = await createPurchase(data, ctx.userId);
      revalidateInventoryPaths();
      return created;
    },
  });
}

export async function createStockAdjustmentAction(rawData: unknown) {
  return executeGuardedAction({
    schema: stockAdjustmentSchema,
    requiredRole: "admin",
    rawData,
    action: async (data, ctx) => {
      const result = await createStockAdjustment(data, ctx.userId);
      revalidateInventoryPaths();
      return result;
    },
  });
}
