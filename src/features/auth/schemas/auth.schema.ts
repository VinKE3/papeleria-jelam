import { z } from "zod";

export const loginSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(2, "Ingresa tu usuario")
      .max(50, "Usuario demasiado largo"),
    password: z
      .string()
      .min(6, "La contraseña debe tener al menos 6 caracteres")
      .max(128, "Contraseña demasiado larga"),
  })
  .strict();

export type LoginInput = z.infer<typeof loginSchema>;
