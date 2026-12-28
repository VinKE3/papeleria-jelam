import { z } from "zod";

export const singlePaymentMethodSchema = z.enum([
  "cash",
  "yape",
  "plin",
  "transfer",
  "card",
]);

export const posPaymentMethodSchema = z.enum([
  "cash",
  "yape",
  "plin",
  "transfer",
  "card",
  "mixed",
]);

export const saleCartItemSchema = z
  .object({
    productId: z.string().uuid("Producto inválido"),
    quantity: z
      .number({ message: "Cantidad inválida" })
      .int("La cantidad debe ser entera")
      .min(1, "La cantidad mínima es 1")
      .max(9999, "Cantidad fuera de rango"),
  })
  .strict();

export const salePaymentPartSchema = z
  .object({
    method: singlePaymentMethodSchema,
    amount: z
      .number({ message: "Monto de pago inválido" })
      .finite("Monto inválido")
      .positive("El monto de cada pago debe ser mayor a 0")
      .max(999999.99, "Monto fuera de rango"),
  })
  .strict();

export const createSaleSchema = z
  .object({
    items: z
      .array(saleCartItemSchema)
      .min(1, "Agrega al menos un producto o servicio al carrito")
      .max(100, "Máximo 100 líneas por ticket"),
    discount: z
      .number({ message: "Descuento inválido" })
      .finite("Descuento inválido")
      .min(0, "El descuento no puede ser negativo")
      .max(999999.99, "Descuento fuera de rango"),
    paymentMethod: posPaymentMethodSchema,
    payments: z.array(salePaymentPartSchema).max(6).optional(),
    cashReceived: z
      .number({ message: "Monto recibido inválido" })
      .finite("Monto recibido inválido")
      .min(0, "El efectivo recibido no puede ser negativo")
      .max(999999.99, "Monto fuera de rango")
      .nullable()
      .optional(),
    notes: z.string().trim().max(240, "Nota demasiado larga").optional(),
  })
  .strict();

export const voidSaleSchema = z
  .object({
    saleId: z.string().uuid("ID de venta inválido"),
    reason: z
      .string()
      .trim()
      .min(3, "Indica brevemente el motivo de anulación (mín. 3 caracteres)")
      .max(240, "Motivo demasiado largo"),
  })
  .strict();

export type SinglePaymentMethod = z.infer<typeof singlePaymentMethodSchema>;
export type PosPaymentMethod = z.infer<typeof posPaymentMethodSchema>;
export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type VoidSaleInput = z.infer<typeof voidSaleSchema>;
