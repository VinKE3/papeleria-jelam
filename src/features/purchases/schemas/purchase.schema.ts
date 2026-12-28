import { z } from "zod";

export const purchaseLineSchema = z
  .object({
    productId: z.string().uuid("Producto inválido"),
    quantityUnits: z
      .number({ message: "Cantidad inválida" })
      .int("Las unidades deben ser un número entero")
      .min(1, "La cantidad mínima es 1")
      .max(999999, "Cantidad fuera de rango"),
    lineTotal: z
      .number({ message: "Costo total inválido" })
      .finite("Costo total inválido")
      .positive("El costo total debe ser mayor a S/ 0.00")
      .max(999999.99, "Costo fuera de rango"),
  })
  .strict();

export const createPurchaseSchema = z
  .object({
    supplierName: z
      .string()
      .trim()
      .min(2, "Indica el nombre del proveedor o mayorista")
      .max(140, "Nombre de proveedor demasiado largo"),
    documentNumber: z.string().trim().max(60, "Número de comprobante demasiado largo"),
    paidFromCashRegister: z.boolean(),
    notes: z.string().trim().max(300, "Nota demasiado larga"),
    items: z
      .array(purchaseLineSchema)
      .min(1, "Agrega al menos un producto a la compra")
      .max(100, "Máximo 100 productos por compra"),
  })
  .strict();

export const stockAdjustmentSchema = z
  .object({
    productId: z.string().uuid("Producto inválido"),
    type: z.enum(["waste", "adjustment_out", "adjustment_in"]),
    quantity: z
      .number({ message: "Cantidad inválida" })
      .int("La cantidad debe ser entera")
      .min(1, "La cantidad mínima es 1")
      .max(999999, "Cantidad fuera de rango"),
    reason: z
      .string()
      .trim()
      .min(3, "Describe brevemente el motivo (mín. 3 caracteres)")
      .max(240, "Motivo demasiado largo"),
  })
  .strict();

export type CreatePurchaseInput = z.infer<typeof createPurchaseSchema>;
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;
