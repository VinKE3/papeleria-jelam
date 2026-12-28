import { z } from "zod";

export const manualCashCategoryEnum = z.enum([
  "opening_addition",
  "supplier_payment",
  "operating_expense",
  "owner_withdrawal",
  "other",
]);

export type ManualCashCategory = z.infer<typeof manualCashCategoryEnum>;

export const openCashRegisterSchema = z
  .object({
    openingAmount: z
      .number({ message: "Ingresa un monto válido" })
      .finite("Monto inválido")
      .min(0, "El sencillo inicial no puede ser negativo")
      .max(999999.99, "Monto fuera de rango"),
    notes: z.string().trim().max(300, "Nota demasiado larga"),
  })
  .strict();

export const createCashMovementSchema = z
  .object({
    type: z.enum(["income", "expense"]),
    category: manualCashCategoryEnum,
    amount: z
      .number({ message: "Ingresa un monto válido" })
      .finite("Monto inválido")
      .positive("El monto debe ser mayor a S/ 0.00")
      .max(999999.99, "Monto fuera de rango"),
    description: z
      .string()
      .trim()
      .min(3, "Describe brevemente el motivo (mín. 3 caracteres)")
      .max(240, "Descripción demasiado larga"),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.type === "income") {
      if (data.category !== "opening_addition" && data.category !== "other") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["category"],
          message: "Categoría no válida para un ingreso",
        });
      }
    } else if (data.category === "opening_addition") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["category"],
        message: "Categoría no válida para un egreso",
      });
    }
  });

export const closeCashRegisterSchema = z
  .object({
    cashRegisterId: z.string().uuid("ID de caja inválido"),
    countedCash: z
      .number({ message: "Ingresa el efectivo contado" })
      .finite("Monto inválido")
      .min(0, "El efectivo contado no puede ser negativo")
      .max(999999.99, "Monto fuera de rango"),
    notes: z.string().trim().max(400, "Nota demasiado larga"),
  })
  .strict();

export const deleteCashMovementSchema = z
  .object({
    movementId: z.string().uuid("ID de movimiento inválido"),
  })
  .strict();

export type OpenCashRegisterInput = z.infer<typeof openCashRegisterSchema>;
export type CreateCashMovementInput = z.infer<typeof createCashMovementSchema>;
export type CloseCashRegisterInput = z.infer<typeof closeCashRegisterSchema>;
