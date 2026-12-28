import { z } from "zod";

export const productTypeSchema = z.enum(["product", "service"]);

const productFields = {
  name: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(160, "El nombre es demasiado largo"),
  categoryId: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || z.string().uuid().safeParse(val).success,
      "Categoría inválida"
    ),
  sku: z.string().trim().max(60, "SKU demasiado largo"),
  barcode: z.string().trim().max(64, "Código de barras demasiado largo"),
  type: productTypeSchema,
  unitLabel: z
    .string()
    .trim()
    .min(1, "Indica la unidad")
    .max(40, "Unidad demasiado larga"),
  costPrice: z
    .number({ message: "Ingresa un costo válido" })
    .finite("Costo inválido")
    .min(0, "El costo no puede ser negativo")
    .max(999999.9999, "Costo fuera de rango"),
  salePrice: z
    .number({ message: "Ingresa un precio válido" })
    .finite("Precio inválido")
    .min(0, "El precio no puede ser negativo")
    .max(999999.99, "Precio fuera de rango"),
  stock: z
    .number({ message: "Ingresa un stock válido" })
    .int("El stock debe ser un número entero")
    .min(0, "El stock no puede ser negativo")
    .max(999999, "Stock fuera de rango"),
  minStock: z
    .number({ message: "Ingresa un stock mínimo válido" })
    .int("El stock mínimo debe ser entero")
    .min(0, "El stock mínimo no puede ser negativo")
    .max(999999, "Stock mínimo fuera de rango"),
  isQuickAccess: z.boolean(),
};

export const createProductSchema = z.object(productFields).strict();

export const updateProductSchema = z
  .object({
    id: z.string().uuid("ID de producto inválido"),
    ...productFields,
    stockAdjustmentReason: z.string().trim().max(200, "Motivo demasiado largo").optional(),
  })
  .strict();

export const toggleProductActiveSchema = z
  .object({
    id: z.string().uuid("ID de producto inválido"),
    isActive: z.boolean(),
  })
  .strict();

export const toggleProductQuickAccessSchema = z
  .object({
    id: z.string().uuid("ID de producto inválido"),
    isQuickAccess: z.boolean(),
  })
  .strict();

export const archiveProductSchema = z
  .object({
    id: z.string().uuid("ID de producto inválido"),
  })
  .strict();

export const createCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "El nombre debe tener al menos 2 caracteres")
      .max(80, "El nombre es demasiado largo"),
    description: z.string().trim().max(240, "Descripción demasiado larga"),
  })
  .strict();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
