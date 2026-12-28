import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "El usuario debe tener al menos 3 caracteres")
  .max(50, "El usuario es demasiado largo")
  .regex(/^[a-z0-9._-]+$/, "Solo minúsculas, números, punto, guion y guion bajo");

export const createUserSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Ingresa el nombre completo")
      .max(120, "Nombre demasiado largo"),
    username: usernameSchema,
    role: z.enum(["admin", "user"]),
    password: z
      .string()
      .min(6, "La contraseña debe tener al menos 6 caracteres")
      .max(128, "Contraseña demasiado larga"),
  })
  .strict();

export const toggleUserActiveSchema = z
  .object({
    targetUserId: z.string().uuid("ID de usuario inválido"),
    isActive: z.boolean(),
  })
  .strict();

export const updateUserRoleSchema = z
  .object({
    targetUserId: z.string().uuid("ID de usuario inválido"),
    role: z.enum(["admin", "user"]),
  })
  .strict();

export const resetUserPasswordSchema = z
  .object({
    targetUserId: z.string().uuid("ID de usuario inválido"),
    newPassword: z
      .string()
      .min(6, "La nueva contraseña debe tener al menos 6 caracteres")
      .max(128, "Contraseña demasiado larga"),
  })
  .strict();

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type ToggleUserActiveInput = z.infer<typeof toggleUserActiveSchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type ResetUserPasswordInput = z.infer<typeof resetUserPasswordSchema>;
