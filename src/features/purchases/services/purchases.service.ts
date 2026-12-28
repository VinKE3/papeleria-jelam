import { and, asc, desc, eq, gte, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  cashMovements,
  cashRegisters,
  categories,
  products,
  purchaseItems,
  purchases,
  salePayments,
  sales,
  stockMovements,
  users,
} from "@/db/schema";
import type {
  CreatePurchaseInput,
  StockAdjustmentInput,
} from "../schemas/purchase.schema";

export type PurchaseItemDetail = {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  quantityUnits: number;
  unitCost: number;
  lineTotal: number;
};

export type PurchaseSummaryRecord = {
  id: string;
  supplierName: string;
  documentNumber: string | null;
  totalAmount: number;
  paidFromCashRegister: boolean;
  notes: string | null;
  purchasedAt: Date;
  userName: string;
  items: PurchaseItemDetail[];
};

export type PurchaseProductOption = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  categoryName: string | null;
  unitLabel: string;
  costPrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
};

export type KardexMovementRecord = {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  type: "purchase" | "sale" | "adjustment_in" | "adjustment_out" | "waste" | "sale_void";
  quantityDelta: number;
  stockAfter: number;
  unitCost: number | null;
  reason: string | null;
  userName: string;
  createdAt: Date;
};

export type PurchasesOverview = {
  purchases: PurchaseSummaryRecord[];
  products: PurchaseProductOption[];
  lowStockProducts: PurchaseProductOption[];
  kardex: KardexMovementRecord[];
  activeRegister: {
    id: string;
    expectedCash: number;
  } | null;
  summary: {
    totalPurchasedAmount: number;
    purchasesCount: number;
    lowStockCount: number;
    wasteCount: number;
  };
};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round4(n: number): number {
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

type DbExecutor = Pick<typeof db, "select">;

async function computeOpenRegisterCash(
  executor: DbExecutor,
  registerId: string,
  openingAmount: number
): Promise<number> {
  const [cashPayments, manualMoves] = await Promise.all([
    executor
      .select({ amount: salePayments.amount })
      .from(salePayments)
      .innerJoin(sales, eq(salePayments.saleId, sales.id))
      .where(
        and(
          eq(sales.cashRegisterId, registerId),
          eq(sales.status, "completed"),
          isNull(sales.deletedAt),
          eq(salePayments.method, "cash")
        )
      ),
    executor
      .select({ type: cashMovements.type, amount: cashMovements.amount })
      .from(cashMovements)
      .where(
        and(
          eq(cashMovements.cashRegisterId, registerId),
          isNull(cashMovements.deletedAt),
          ne(cashMovements.category, "sale")
        )
      ),
  ]);

  let cashSales = 0;
  for (const row of cashPayments) {
    cashSales += Number.parseFloat(row.amount);
  }

  let income = 0;
  let expense = 0;
  for (const mov of manualMoves) {
    const amount = Number.parseFloat(mov.amount);
    if (mov.type === "income") income += amount;
    else expense += amount;
  }

  return round2(openingAmount + cashSales + income - expense);
}

export async function getPurchasesOverview(): Promise<PurchasesOverview> {
  const [rawPurchases, rawProducts, rawKardex, [openReg]] = await Promise.all([
    db
      .select({
        id: purchases.id,
        supplierName: purchases.supplierName,
        documentNumber: purchases.documentNumber,
        totalAmount: purchases.totalAmount,
        paidFromCashRegister: purchases.paidFromCashRegister,
        notes: purchases.notes,
        purchasedAt: purchases.purchasedAt,
        userName: users.fullName,
      })
      .from(purchases)
      .leftJoin(users, eq(purchases.userId, users.id))
      .where(isNull(purchases.deletedAt))
      .orderBy(desc(purchases.purchasedAt))
      .limit(200),
    db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        barcode: products.barcode,
        categoryName: categories.name,
        unitLabel: products.unitLabel,
        costPrice: products.costPrice,
        salePrice: products.salePrice,
        stock: products.stock,
        minStock: products.minStock,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(
        and(
          eq(products.type, "product"),
          eq(products.isActive, true),
          isNull(products.deletedAt)
        )
      )
      .orderBy(asc(products.name)),
    db
      .select({
        id: stockMovements.id,
        productId: stockMovements.productId,
        productName: products.name,
        productSku: products.sku,
        type: stockMovements.type,
        quantityDelta: stockMovements.quantityDelta,
        stockAfter: stockMovements.stockAfter,
        unitCost: stockMovements.unitCost,
        reason: stockMovements.reason,
        createdAt: stockMovements.createdAt,
        userName: users.fullName,
      })
      .from(stockMovements)
      .innerJoin(products, eq(stockMovements.productId, products.id))
      .leftJoin(users, eq(stockMovements.userId, users.id))
      .orderBy(desc(stockMovements.createdAt))
      .limit(300),
    db
      .select({
        id: cashRegisters.id,
        openingAmount: cashRegisters.openingAmount,
      })
      .from(cashRegisters)
      .where(and(eq(cashRegisters.status, "open"), isNull(cashRegisters.deletedAt)))
      .limit(1),
  ]);

  const itemsByPurchase = new Map<string, PurchaseItemDetail[]>();
  if (rawPurchases.length > 0) {
    const purchaseIds = rawPurchases.map((p) => p.id);
    const rawItems = await db
      .select({
        id: purchaseItems.id,
        purchaseId: purchaseItems.purchaseId,
        productId: purchaseItems.productId,
        productName: products.name,
        productSku: products.sku,
        quantityUnits: purchaseItems.quantityUnits,
        unitCost: purchaseItems.unitCost,
        lineTotal: purchaseItems.lineTotal,
      })
      .from(purchaseItems)
      .innerJoin(products, eq(purchaseItems.productId, products.id))
      .where(inArray(purchaseItems.purchaseId, purchaseIds));

    for (const item of rawItems) {
      const list = itemsByPurchase.get(item.purchaseId) ?? [];
      list.push({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        productSku: item.productSku,
        quantityUnits: item.quantityUnits,
        unitCost: round4(Number.parseFloat(item.unitCost)),
        lineTotal: round2(Number.parseFloat(item.lineTotal)),
      });
      itemsByPurchase.set(item.purchaseId, list);
    }
  }

  const mappedPurchases: PurchaseSummaryRecord[] = rawPurchases.map((p) => ({
    id: p.id,
    supplierName: p.supplierName,
    documentNumber: p.documentNumber,
    totalAmount: round2(Number.parseFloat(p.totalAmount)),
    paidFromCashRegister: p.paidFromCashRegister,
    notes: p.notes,
    purchasedAt: p.purchasedAt,
    userName: p.userName ?? "Dueño",
    items: itemsByPurchase.get(p.id) ?? [],
  }));

  const mappedProducts: PurchaseProductOption[] = rawProducts.map((p) => ({
    id: p.id,
    name: p.name,
    sku: p.sku,
    barcode: p.barcode,
    categoryName: p.categoryName,
    unitLabel: p.unitLabel,
    costPrice: round4(Number.parseFloat(p.costPrice)),
    salePrice: round2(Number.parseFloat(p.salePrice)),
    stock: p.stock,
    minStock: p.minStock,
  }));

  const lowStockProducts = mappedProducts
    .filter((p) => p.stock <= p.minStock)
    .sort((a, b) => a.stock - b.stock);

  const kardex: KardexMovementRecord[] = rawKardex.map((k) => ({
    id: k.id,
    productId: k.productId,
    productName: k.productName,
    productSku: k.productSku,
    type: k.type,
    quantityDelta: k.quantityDelta,
    stockAfter: k.stockAfter,
    unitCost: k.unitCost ? round4(Number.parseFloat(k.unitCost)) : null,
    reason: k.reason,
    userName: k.userName ?? "Usuario",
    createdAt: k.createdAt,
  }));

  let activeRegister: PurchasesOverview["activeRegister"] = null;
  if (openReg) {
    const openingAmount = round2(Number.parseFloat(openReg.openingAmount));
    const expectedCash = await computeOpenRegisterCash(db, openReg.id, openingAmount);
    activeRegister = { id: openReg.id, expectedCash };
  }

  const totalPurchasedAmount = round2(
    mappedPurchases.reduce((acc, p) => acc + p.totalAmount, 0)
  );
  const wasteCount = kardex.filter((k) => k.type === "waste").length;

  return {
    purchases: mappedPurchases,
    products: mappedProducts,
    lowStockProducts,
    kardex,
    activeRegister,
    summary: {
      totalPurchasedAmount,
      purchasesCount: mappedPurchases.length,
      lowStockCount: lowStockProducts.length,
      wasteCount,
    },
  };
}

export async function createPurchase(
  input: CreatePurchaseInput,
  actorUserId: string
) {
  return db.transaction(async (tx) => {
    // 1. Consolidar líneas duplicadas por producto
    const byProduct = new Map<string, { quantityUnits: number; lineTotal: number }>();
    for (const item of input.items) {
      const prev = byProduct.get(item.productId) ?? { quantityUnits: 0, lineTotal: 0 };
      byProduct.set(item.productId, {
        quantityUnits: prev.quantityUnits + item.quantityUnits,
        lineTotal: round2(prev.lineTotal + round2(item.lineTotal)),
      });
    }

    const productIds = Array.from(byProduct.keys());
    const dbProducts = await tx
      .select()
      .from(products)
      .where(and(inArray(products.id, productIds), isNull(products.deletedAt)));

    if (dbProducts.length !== productIds.length) {
      throw new Error("Uno o más productos no existen o fueron archivados.");
    }

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));
    let totalAmount = 0;

    for (const [productId, line] of byProduct.entries()) {
      const prod = productMap.get(productId);
      if (!prod || prod.type !== "product") {
        throw new Error("Solo se pueden registrar compras para productos físicos.");
      }
      totalAmount += line.lineTotal;
    }
    totalAmount = round2(totalAmount);

    // 2. Validar caja abierta si el pago sale de Caja Chica
    let cashRegisterId: string | null = null;
    if (input.paidFromCashRegister) {
      const [openReg] = await tx
        .select({
          id: cashRegisters.id,
          openingAmount: cashRegisters.openingAmount,
        })
        .from(cashRegisters)
        .where(and(eq(cashRegisters.status, "open"), isNull(cashRegisters.deletedAt)))
        .limit(1);

      if (!openReg) {
        throw new Error(
          "Debes abrir la Caja Chica para pagar esta compra con efectivo de caja."
        );
      }

      const openingAmount = round2(Number.parseFloat(openReg.openingAmount));
      const available = await computeOpenRegisterCash(tx, openReg.id, openingAmount);
      if (totalAmount > available) {
        throw new Error(
          `El total de la compra (S/ ${totalAmount.toFixed(2)}) supera el efectivo disponible en caja (S/ ${available.toFixed(2)}).`
        );
      }

      cashRegisterId = openReg.id;
    }

    // 3. Insertar cabecera de compra
    const [createdPurchase] = await tx
      .insert(purchases)
      .values({
        userId: actorUserId,
        supplierName: input.supplierName.trim(),
        documentNumber: input.documentNumber.trim() || null,
        totalAmount: totalAmount.toFixed(2),
        paidFromCashRegister: input.paidFromCashRegister,
        cashRegisterId,
        notes: input.notes.trim() || null,
      })
      .returning();

    // 4. Insertar líneas, actualizar stock y costo promedio ponderado + Kardex
    for (const [productId, line] of byProduct.entries()) {
      const prod = productMap.get(productId)!;
      const unitCost = round4(line.lineTotal / line.quantityUnits);
      const prevStock = Math.max(0, prod.stock);
      const prevCost = Number.parseFloat(prod.costPrice);
      const newStock = prevStock + line.quantityUnits;
      const weightedCost =
        prevStock > 0
          ? round4((prevStock * prevCost + line.lineTotal) / newStock)
          : unitCost;

      await tx.insert(purchaseItems).values({
        purchaseId: createdPurchase.id,
        productId,
        quantityUnits: line.quantityUnits,
        unitCost: unitCost.toFixed(4),
        lineTotal: line.lineTotal.toFixed(2),
      });

      await tx
        .update(products)
        .set({
          stock: newStock,
          costPrice: weightedCost.toFixed(4),
          updatedAt: new Date(),
        })
        .where(eq(products.id, productId));

      await tx.insert(stockMovements).values({
        productId,
        userId: actorUserId,
        type: "purchase",
        quantityDelta: line.quantityUnits,
        stockAfter: newStock,
        unitCost: unitCost.toFixed(4),
        reason: `Compra a ${input.supplierName.trim()}`,
        referenceId: createdPurchase.id,
      });
    }

    // 5. Registrar egreso automático en Caja Chica si corresponde
    if (cashRegisterId) {
      const docLabel = input.documentNumber.trim()
        ? ` (${input.documentNumber.trim()})`
        : "";
      await tx.insert(cashMovements).values({
        cashRegisterId,
        userId: actorUserId,
        type: "expense",
        category: "supplier_payment",
        amount: totalAmount.toFixed(2),
        description: `Compra: ${input.supplierName.trim()}${docLabel}`,
        referenceId: createdPurchase.id,
      });
    }

    return {
      id: createdPurchase.id,
      totalAmount,
      paidFromCashRegister: input.paidFromCashRegister,
    };
  });
}

export async function createStockAdjustment(
  input: StockAdjustmentInput,
  actorUserId: string
) {
  return db.transaction(async (tx) => {
    const [prod] = await tx
      .select()
      .from(products)
      .where(and(eq(products.id, input.productId), isNull(products.deletedAt)))
      .limit(1);

    if (!prod || prod.type !== "product") {
      throw new Error("Solo se puede ajustar stock de productos físicos.");
    }

    let stockAfter = prod.stock;
    let delta = input.quantity;

    if (input.type === "adjustment_in") {
      const [updated] = await tx
        .update(products)
        .set({
          stock: sql`${products.stock} + ${input.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(products.id, prod.id))
        .returning({ stock: products.stock });
      stockAfter = updated.stock;
      delta = input.quantity;
    } else {
      const [updated] = await tx
        .update(products)
        .set({
          stock: sql`${products.stock} - ${input.quantity}`,
          updatedAt: new Date(),
        })
        .where(and(eq(products.id, prod.id), gte(products.stock, input.quantity)))
        .returning({ stock: products.stock });

      if (!updated) {
        throw new Error(
          `Stock insuficiente para "${prod.name}" (disponible: ${prod.stock}).`
        );
      }

      stockAfter = updated.stock;
      delta = -input.quantity;
    }

    await tx.insert(stockMovements).values({
      productId: prod.id,
      userId: actorUserId,
      type: input.type,
      quantityDelta: delta,
      stockAfter,
      unitCost: prod.costPrice,
      reason: input.reason.trim(),
    });

    return {
      productId: prod.id,
      productName: prod.name,
      stockAfter,
      delta,
    };
  });
}
