"use server";

import { revalidatePath } from "next/cache";
import { executeGuardedAction } from "@/lib/security/action-guard";
import {
  archiveProductSchema,
  createCategorySchema,
  createProductSchema,
  toggleProductActiveSchema,
  toggleProductQuickAccessSchema,
  updateProductSchema,
} from "../schemas/product.schema";
import {
  archiveProduct,
  createCategory,
  createProduct,
  toggleProductActive,
  toggleProductQuickAccess,
  updateProduct,
} from "../services/products.service";

function revalidateCatalogPaths() {
  revalidatePath("/dashboard/productos");
  revalidatePath("/dashboard", "layout");
}

export async function createProductAction(rawData: unknown) {
  return executeGuardedAction({
    schema: createProductSchema,
    requiredRole: "admin",
    rawData,
    action: async (data, ctx) => {
      const created = await createProduct(data, ctx.userId);
      revalidateCatalogPaths();
      return created;
    },
  });
}

export async function updateProductAction(rawData: unknown) {
  return executeGuardedAction({
    schema: updateProductSchema,
    requiredRole: "admin",
    rawData,
    action: async (data, ctx) => {
      const updated = await updateProduct(data, ctx.userId);
      revalidateCatalogPaths();
      return updated;
    },
  });
}

export async function toggleProductActiveAction(rawData: unknown) {
  return executeGuardedAction({
    schema: toggleProductActiveSchema,
    requiredRole: "admin",
    rawData,
    action: async (data) => {
      const updated = await toggleProductActive(data.id, data.isActive);
      revalidateCatalogPaths();
      return updated;
    },
  });
}

export async function toggleProductQuickAccessAction(rawData: unknown) {
  return executeGuardedAction({
    schema: toggleProductQuickAccessSchema,
    requiredRole: "admin",
    rawData,
    action: async (data) => {
      const updated = await toggleProductQuickAccess(data.id, data.isQuickAccess);
      revalidateCatalogPaths();
      return updated;
    },
  });
}

export async function archiveProductAction(rawData: unknown) {
  return executeGuardedAction({
    schema: archiveProductSchema,
    requiredRole: "admin",
    rawData,
    action: async (data) => {
      const archived = await archiveProduct(data.id);
      revalidateCatalogPaths();
      return archived;
    },
  });
}

export async function createCategoryAction(rawData: unknown) {
  return executeGuardedAction({
    schema: createCategorySchema,
    requiredRole: "admin",
    rawData,
    action: async (data) => {
      const created = await createCategory(data);
      revalidateCatalogPaths();
      return created;
    },
  });
}
