"use server";

import { revalidatePath } from "next/cache";
import { executeGuardedAction } from "@/lib/security/action-guard";
import {
  createUserSchema,
  resetUserPasswordSchema,
  toggleUserActiveSchema,
  updateUserRoleSchema,
} from "../schemas/user.schema";
import {
  createUser,
  resetUserPassword,
  toggleUserActive,
  updateUserRole,
} from "../services/users.service";

export async function createUserAction(rawData: unknown) {
  return executeGuardedAction({
    schema: createUserSchema,
    requiredRole: "admin",
    rawData,
    action: async (data) => {
      const created = await createUser(data);
      revalidatePath("/dashboard/usuarios");
      revalidatePath("/dashboard");
      return created;
    },
  });
}

export async function toggleUserActiveAction(rawData: unknown) {
  return executeGuardedAction({
    schema: toggleUserActiveSchema,
    requiredRole: "admin",
    rawData,
    action: async (data, ctx) => {
      const updated = await toggleUserActive(data, ctx);
      revalidatePath("/dashboard/usuarios");
      revalidatePath("/dashboard");
      return updated;
    },
  });
}

export async function updateUserRoleAction(rawData: unknown) {
  return executeGuardedAction({
    schema: updateUserRoleSchema,
    requiredRole: "admin",
    rawData,
    action: async (data, ctx) => {
      const updated = await updateUserRole(data, ctx);
      revalidatePath("/dashboard/usuarios");
      return updated;
    },
  });
}

export async function resetUserPasswordAction(rawData: unknown) {
  return executeGuardedAction({
    schema: resetUserPasswordSchema,
    requiredRole: "admin",
    rawData,
    action: async (data, ctx) => {
      return resetUserPassword(data, ctx);
    },
  });
}
