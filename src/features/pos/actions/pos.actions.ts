"use server";

import { revalidatePath } from "next/cache";
import { executeGuardedAction } from "@/lib/security/action-guard";
import { createSaleSchema, voidSaleSchema } from "../schemas/pos.schema";
import { createSale, voidSale } from "../services/pos.service";

function revalidatePosPaths() {
  revalidatePath("/dashboard/pos");
  revalidatePath("/dashboard/caja");
  revalidatePath("/dashboard/productos");
  revalidatePath("/dashboard", "layout");
}

export async function createSaleAction(rawData: unknown) {
  return executeGuardedAction({
    schema: createSaleSchema,
    requiredRole: "user",
    rawData,
    action: async (data, ctx) => {
      const receipt = await createSale(data, ctx.userId);
      revalidatePosPaths();
      return receipt;
    },
  });
}

export async function voidSaleAction(rawData: unknown) {
  return executeGuardedAction({
    schema: voidSaleSchema,
    requiredRole: "admin",
    rawData,
    action: async (data, ctx) => {
      const voided = await voidSale(data, ctx.userId);
      revalidatePosPaths();
      return voided;
    },
  });
}
