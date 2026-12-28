import { and, asc, count, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, products, stockMovements } from "@/db/schema";
import type {
  CreateCategoryInput,
  CreateProductInput,
  UpdateProductInput,
} from "../schemas/product.schema";

export type CatalogCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  productCount: number;
};

export type CatalogProduct = {
  id: string;
  categoryId: string | null;
  categoryName: string | null;
  name: string;
  sku: string;
  barcode: string | null;
  type: "product" | "service";
  unitLabel: string;
  salePrice: number;
  stock: number;
  minStock: number;
  isQuickAccess: boolean;
  isActive: boolean;
  updatedAt: Date;
  /** Solo se envía cuando el usuario es dueño (admin / super_admin) */
  costPrice?: number;
};

export type CatalogSummary = {
  totalActive: number;
  physicalCount: number;
  serviceCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  quickAccessCount: number;
  inventoryCostValue?: number;
  inventorySaleValue?: number;
  avgMarginPercent?: number;
};

function slugifyCategory(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function listCategories(): Promise<CatalogCategory[]> {
  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      sortOrder: categories.sortOrder,
      productCount: count(products.id),
    })
    .from(categories)
    .leftJoin(
      products,
      and(eq(products.categoryId, categories.id), isNull(products.deletedAt))
    )
    .where(and(eq(categories.isActive, true), isNull(categories.deletedAt)))
    .groupBy(categories.id)
    .orderBy(asc(categories.sortOrder), asc(categories.name));

  return rows.map((row) => ({
    ...row,
    productCount: Number(row.productCount),
  }));
}

export async function listProducts(isOwner: boolean): Promise<{
  products: CatalogProduct[];
  summary: CatalogSummary;
}> {
  const rows = await db
    .select({
      id: products.id,
      categoryId: products.categoryId,
      categoryName: categories.name,
      name: products.name,
      sku: products.sku,
      barcode: products.barcode,
      type: products.type,
      unitLabel: products.unitLabel,
      costPrice: products.costPrice,
      salePrice: products.salePrice,
      stock: products.stock,
      minStock: products.minStock,
      isQuickAccess: products.isQuickAccess,
      isActive: products.isActive,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(isNull(products.deletedAt))
    .orderBy(desc(products.updatedAt), asc(products.name));

  let totalActive = 0;
  let physicalCount = 0;
  let serviceCount = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let quickAccessCount = 0;
  let inventoryCostValue = 0;
  let inventorySaleValue = 0;
  let marginSum = 0;
  let marginItems = 0;

  const mapped: CatalogProduct[] = rows.map((row) => {
    const salePrice = Number.parseFloat(row.salePrice);
    const costPrice = Number.parseFloat(row.costPrice);

    if (row.isActive) {
      totalActive += 1;
      if (row.isQuickAccess) quickAccessCount += 1;
      if (row.type === "service") {
        serviceCount += 1;
      } else {
        physicalCount += 1;
        if (row.stock <= 0) {
          outOfStockCount += 1;
        } else if (row.stock <= row.minStock) {
          lowStockCount += 1;
        }
        inventoryCostValue += costPrice * row.stock;
        inventorySaleValue += salePrice * row.stock;
      }
      if (salePrice > 0) {
        marginSum += ((salePrice - costPrice) / salePrice) * 100;
        marginItems += 1;
      }
    }

    const base: CatalogProduct = {
      id: row.id,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      name: row.name,
      sku: row.sku,
      barcode: row.barcode,
      type: row.type,
      unitLabel: row.unitLabel,
      salePrice,
      stock: row.stock,
      minStock: row.minStock,
      isQuickAccess: row.isQuickAccess,
      isActive: row.isActive,
      updatedAt: row.updatedAt,
    };

    if (isOwner) {
      base.costPrice = costPrice;
    }

    return base;
  });

  const summary: CatalogSummary = {
    totalActive,
    physicalCount,
    serviceCount,
    lowStockCount,
    outOfStockCount,
    quickAccessCount,
    ...(isOwner
      ? {
          inventoryCostValue,
          inventorySaleValue,
          avgMarginPercent: marginItems > 0 ? marginSum / marginItems : 0,
        }
      : {}),
  };

  return { products: mapped, summary };
}

export async function generateNextSku(): Promise<string> {
  const existing = await db
    .select({ sku: products.sku })
    .from(products)
    .where(sql`${products.sku} ~ '^JEL-[0-9]+$'`);

  let maxNum = 0;
  for (const row of existing) {
    const match = /^JEL-(\d+)$/.exec(row.sku);
    if (match) {
      const num = Number.parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }

  let candidateNum = maxNum + 1;
  while (true) {
    const candidate = `JEL-${String(candidateNum).padStart(4, "0")}`;
    const [collision] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.sku, candidate))
      .limit(1);
    if (!collision) return candidate;
    candidateNum += 1;
  }
}

export async function createProduct(
  input: CreateProductInput,
  actorUserId: string
): Promise<CatalogProduct> {
  const normalizedBarcode = input.barcode.trim() || null;
  const normalizedCategoryId = input.categoryId.trim() || null;
  const resolvedSku = input.sku.trim().toUpperCase() || (await generateNextSku());
  const resolvedStock = input.type === "service" ? 0 : input.stock;
  const resolvedMinStock = input.type === "service" ? 0 : input.minStock;

  if (normalizedBarcode) {
    const [dupBarcode] = await db
      .select({ id: products.id, name: products.name })
      .from(products)
      .where(eq(products.barcode, normalizedBarcode))
      .limit(1);
    if (dupBarcode) {
      throw new Error(
        `El código de barras "${normalizedBarcode}" ya está asignado a "${dupBarcode.name}".`
      );
    }
  }

  const [dupSku] = await db
    .select({ id: products.id, name: products.name })
    .from(products)
    .where(eq(products.sku, resolvedSku))
    .limit(1);
  if (dupSku) {
    throw new Error(`El código interno (SKU) "${resolvedSku}" ya existe.`);
  }

  if (normalizedCategoryId) {
    const [cat] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.id, normalizedCategoryId), isNull(categories.deletedAt)))
      .limit(1);
    if (!cat) {
      throw new Error("La categoría seleccionada no existe.");
    }
  }

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(products)
      .values({
        name: input.name,
        categoryId: normalizedCategoryId,
        sku: resolvedSku,
        barcode: normalizedBarcode,
        type: input.type,
        unitLabel: input.unitLabel,
        costPrice: input.costPrice.toFixed(4),
        salePrice: input.salePrice.toFixed(2),
        stock: resolvedStock,
        minStock: resolvedMinStock,
        isQuickAccess: input.isQuickAccess,
        isActive: true,
      })
      .returning();

    if (input.type === "product" && resolvedStock > 0) {
      await tx.insert(stockMovements).values({
        productId: row.id,
        userId: actorUserId,
        type: "adjustment_in",
        quantityDelta: resolvedStock,
        stockAfter: resolvedStock,
        unitCost: input.costPrice.toFixed(4),
        reason: "Stock inicial al registrar producto",
      });
    }

    return row;
  });

  return {
    id: created.id,
    categoryId: created.categoryId,
    categoryName: null,
    name: created.name,
    sku: created.sku,
    barcode: created.barcode,
    type: created.type,
    unitLabel: created.unitLabel,
    costPrice: Number.parseFloat(created.costPrice),
    salePrice: Number.parseFloat(created.salePrice),
    stock: created.stock,
    minStock: created.minStock,
    isQuickAccess: created.isQuickAccess,
    isActive: created.isActive,
    updatedAt: created.updatedAt,
  };
}

export async function updateProduct(
  input: UpdateProductInput,
  actorUserId: string
): Promise<CatalogProduct> {
  const [current] = await db
    .select()
    .from(products)
    .where(and(eq(products.id, input.id), isNull(products.deletedAt)))
    .limit(1);

  if (!current) {
    throw new Error("Producto no encontrado.");
  }

  const normalizedBarcode = input.barcode.trim() || null;
  const normalizedCategoryId = input.categoryId.trim() || null;
  const resolvedSku = input.sku.trim().toUpperCase() || current.sku;
  const resolvedStock = input.type === "service" ? 0 : input.stock;
  const resolvedMinStock = input.type === "service" ? 0 : input.minStock;

  if (normalizedBarcode) {
    const [dupBarcode] = await db
      .select({ id: products.id, name: products.name })
      .from(products)
      .where(and(eq(products.barcode, normalizedBarcode), ne(products.id, input.id)))
      .limit(1);
    if (dupBarcode) {
      throw new Error(
        `El código de barras "${normalizedBarcode}" ya está asignado a "${dupBarcode.name}".`
      );
    }
  }

  if (resolvedSku !== current.sku) {
    const [dupSku] = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.sku, resolvedSku), ne(products.id, input.id)))
      .limit(1);
    if (dupSku) {
      throw new Error(`El código interno (SKU) "${resolvedSku}" ya existe.`);
    }
  }

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(products)
      .set({
        name: input.name,
        categoryId: normalizedCategoryId,
        sku: resolvedSku,
        barcode: normalizedBarcode,
        type: input.type,
        unitLabel: input.unitLabel,
        costPrice: input.costPrice.toFixed(4),
        salePrice: input.salePrice.toFixed(2),
        stock: resolvedStock,
        minStock: resolvedMinStock,
        isQuickAccess: input.isQuickAccess,
        updatedAt: new Date(),
      })
      .where(eq(products.id, input.id))
      .returning();

    if (input.type === "product" && resolvedStock !== current.stock) {
      const delta = resolvedStock - current.stock;
      await tx.insert(stockMovements).values({
        productId: row.id,
        userId: actorUserId,
        type: delta > 0 ? "adjustment_in" : "adjustment_out",
        quantityDelta: delta,
        stockAfter: resolvedStock,
        unitCost: input.costPrice.toFixed(4),
        reason: input.stockAdjustmentReason?.trim() || "Ajuste manual desde catálogo",
      });
    }

    return row;
  });

  return {
    id: updated.id,
    categoryId: updated.categoryId,
    categoryName: null,
    name: updated.name,
    sku: updated.sku,
    barcode: updated.barcode,
    type: updated.type,
    unitLabel: updated.unitLabel,
    costPrice: Number.parseFloat(updated.costPrice),
    salePrice: Number.parseFloat(updated.salePrice),
    stock: updated.stock,
    minStock: updated.minStock,
    isQuickAccess: updated.isQuickAccess,
    isActive: updated.isActive,
    updatedAt: updated.updatedAt,
  };
}

export async function toggleProductActive(id: string, isActive: boolean) {
  const [updated] = await db
    .update(products)
    .set({ isActive, updatedAt: new Date() })
    .where(and(eq(products.id, id), isNull(products.deletedAt)))
    .returning({ id: products.id, name: products.name, isActive: products.isActive });

  if (!updated) {
    throw new Error("Producto no encontrado.");
  }

  return updated;
}

export async function toggleProductQuickAccess(id: string, isQuickAccess: boolean) {
  const [updated] = await db
    .update(products)
    .set({ isQuickAccess, updatedAt: new Date() })
    .where(and(eq(products.id, id), isNull(products.deletedAt)))
    .returning({
      id: products.id,
      name: products.name,
      isQuickAccess: products.isQuickAccess,
    });

  if (!updated) {
    throw new Error("Producto no encontrado.");
  }

  return updated;
}

export async function archiveProduct(id: string) {
  const [archived] = await db
    .update(products)
    .set({
      deletedAt: new Date(),
      isActive: false,
      isQuickAccess: false,
      barcode: null,
      updatedAt: new Date(),
    })
    .where(and(eq(products.id, id), isNull(products.deletedAt)))
    .returning({ id: products.id, name: products.name });

  if (!archived) {
    throw new Error("Producto no encontrado.");
  }

  return archived;
}

export async function createCategory(input: CreateCategoryInput): Promise<CatalogCategory> {
  const slug = slugifyCategory(input.name);
  if (!slug) {
    throw new Error("El nombre de la categoría no es válido.");
  }

  const [existing] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(sql`lower(${categories.name}) = ${input.name.toLowerCase()} OR ${categories.slug} = ${slug}`)
    .limit(1);

  if (existing) {
    throw new Error(`Ya existe una categoría similar a "${input.name}".`);
  }

  const [maxSort] = await db
    .select({ value: sql<number>`coalesce(max(${categories.sortOrder}), 0)` })
    .from(categories);

  const [created] = await db
    .insert(categories)
    .values({
      name: input.name,
      slug,
      description: input.description.trim() || null,
      sortOrder: Number(maxSort?.value ?? 0) + 1,
      isActive: true,
    })
    .returning();

  return {
    id: created.id,
    name: created.name,
    slug: created.slug,
    description: created.description,
    sortOrder: created.sortOrder,
    productCount: 0,
  };
}
