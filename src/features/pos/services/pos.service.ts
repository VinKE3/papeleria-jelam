import { and, asc, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  cashRegisters,
  categories,
  products,
  saleItems,
  salePayments,
  sales,
  stockMovements,
  users,
} from "@/db/schema";
import type {
  CreateSaleInput,
  PosPaymentMethod,
  SinglePaymentMethod,
  VoidSaleInput,
} from "../schemas/pos.schema";

export type PosCatalogItem = {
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
};

export type PosReceiptLine = {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

export type PosReceiptPayment = {
  method: SinglePaymentMethod;
  amount: number;
};

export type PosShiftSale = {
  id: string;
  ticketCode: string;
  status: "completed" | "voided";
  paymentMethod: PosPaymentMethod;
  subtotal: number;
  discount: number;
  total: number;
  cashReceived: number | null;
  changeGiven: number | null;
  cashierName: string;
  createdAt: Date;
  voidReason: string | null;
  items: PosReceiptLine[];
  payments: PosReceiptPayment[];
};

export type PosInitialData = {
  activeRegister: {
    id: string;
    openedAt: Date;
    openedByName: string;
    openingAmount: number;
  } | null;
  categories: { id: string; name: string }[];
  products: PosCatalogItem[];
  shiftSales: PosShiftSale[];
};

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function round4(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function formatTicketCode(num: number): string {
  return `T-${String(num).padStart(4, "0")}`;
}

export async function getPosInitialData(): Promise<PosInitialData> {
  const [[openRegister], categoryRows, productRows] = await Promise.all([
    db
      .select({
        id: cashRegisters.id,
        openedAt: cashRegisters.openedAt,
        openingAmount: cashRegisters.openingAmount,
        openedByName: users.fullName,
      })
      .from(cashRegisters)
      .leftJoin(users, eq(cashRegisters.openedById, users.id))
      .where(and(eq(cashRegisters.status, "open"), isNull(cashRegisters.deletedAt)))
      .orderBy(desc(cashRegisters.openedAt))
      .limit(1),
    db
      .select({
        id: categories.id,
        name: categories.name,
      })
      .from(categories)
      .where(and(eq(categories.isActive, true), isNull(categories.deletedAt)))
      .orderBy(asc(categories.sortOrder), asc(categories.name)),
    // RBAC estricto: jamás seleccionar ni devolver costPrice en el POS
    db
      .select({
        id: products.id,
        categoryId: products.categoryId,
        categoryName: categories.name,
        name: products.name,
        sku: products.sku,
        barcode: products.barcode,
        type: products.type,
        unitLabel: products.unitLabel,
        salePrice: products.salePrice,
        stock: products.stock,
        minStock: products.minStock,
        isQuickAccess: products.isQuickAccess,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(and(eq(products.isActive, true), isNull(products.deletedAt)))
      .orderBy(desc(products.isQuickAccess), asc(products.name)),
  ]);

  let shiftSales: PosShiftSale[] = [];

  if (openRegister) {
    const rawSales = await db
      .select({
        id: sales.id,
        ticketNumber: sales.ticketNumber,
        status: sales.status,
        paymentMethod: sales.paymentMethod,
        subtotal: sales.subtotal,
        discount: sales.discount,
        total: sales.total,
        cashReceived: sales.cashReceived,
        changeGiven: sales.changeGiven,
        createdAt: sales.createdAt,
        voidReason: sales.voidReason,
        cashierName: users.fullName,
      })
      .from(sales)
      .leftJoin(users, eq(sales.userId, users.id))
      .where(and(eq(sales.cashRegisterId, openRegister.id), isNull(sales.deletedAt)))
      .orderBy(desc(sales.createdAt))
      .limit(200);

    if (rawSales.length > 0) {
      const saleIds = rawSales.map((s) => s.id);
      const [itemRows, paymentRows] = await Promise.all([
        db
          .select({
            saleId: saleItems.saleId,
            productId: saleItems.productId,
            productName: saleItems.productName,
            quantity: saleItems.quantity,
            unitPrice: saleItems.unitPrice,
            lineTotal: saleItems.lineTotal,
          })
          .from(saleItems)
          .where(inArray(saleItems.saleId, saleIds)),
        db
          .select({
            saleId: salePayments.saleId,
            method: salePayments.method,
            amount: salePayments.amount,
          })
          .from(salePayments)
          .where(inArray(salePayments.saleId, saleIds)),
      ]);

      const itemsMap = new Map<string, PosReceiptLine[]>();
      for (const row of itemRows) {
        const list = itemsMap.get(row.saleId) ?? [];
        list.push({
          productId: row.productId,
          name: row.productName,
          quantity: row.quantity,
          unitPrice: round2(Number.parseFloat(row.unitPrice)),
          lineTotal: round2(Number.parseFloat(row.lineTotal)),
        });
        itemsMap.set(row.saleId, list);
      }

      const paymentsMap = new Map<string, PosReceiptPayment[]>();
      for (const row of paymentRows) {
        if (row.method === "mixed") continue;
        const list = paymentsMap.get(row.saleId) ?? [];
        list.push({
          method: row.method,
          amount: round2(Number.parseFloat(row.amount)),
        });
        paymentsMap.set(row.saleId, list);
      }

      shiftSales = rawSales.map((sale) => ({
        id: sale.id,
        ticketCode: formatTicketCode(sale.ticketNumber),
        status: sale.status,
        paymentMethod: sale.paymentMethod,
        subtotal: round2(Number.parseFloat(sale.subtotal)),
        discount: round2(Number.parseFloat(sale.discount)),
        total: round2(Number.parseFloat(sale.total)),
        cashReceived: sale.cashReceived ? round2(Number.parseFloat(sale.cashReceived)) : null,
        changeGiven: sale.changeGiven ? round2(Number.parseFloat(sale.changeGiven)) : null,
        cashierName: sale.cashierName ?? "Cajero",
        createdAt: sale.createdAt,
        voidReason: sale.voidReason,
        items: itemsMap.get(sale.id) ?? [],
        payments: paymentsMap.get(sale.id) ?? [],
      }));
    }
  }

  return {
    activeRegister: openRegister
      ? {
          id: openRegister.id,
          openedAt: openRegister.openedAt,
          openedByName: openRegister.openedByName ?? "Usuario",
          openingAmount: round2(Number.parseFloat(openRegister.openingAmount)),
        }
      : null,
    categories: categoryRows,
    products: productRows.map((p) => ({
      ...p,
      salePrice: round2(Number.parseFloat(p.salePrice)),
    })),
    shiftSales,
  };
}

export async function createSale(
  input: CreateSaleInput,
  actorUserId: string
): Promise<PosShiftSale> {
  return db.transaction(async (tx) => {
    // 1. Validar caja chica abierta
    const [openRegister] = await tx
      .select({ id: cashRegisters.id })
      .from(cashRegisters)
      .where(and(eq(cashRegisters.status, "open"), isNull(cashRegisters.deletedAt)))
      .limit(1);

    if (!openRegister) {
      throw new Error("Debes abrir la Caja Chica antes de registrar ventas.");
    }

    const [cashier] = await tx
      .select({ fullName: users.fullName })
      .from(users)
      .where(eq(users.id, actorUserId))
      .limit(1);

    // 2. Consolidar cantidades por producto
    const qtyByProduct = new Map<string, number>();
    for (const line of input.items) {
      qtyByProduct.set(line.productId, (qtyByProduct.get(line.productId) ?? 0) + line.quantity);
    }

    const productIds = Array.from(qtyByProduct.keys());
    const dbProducts = await tx
      .select()
      .from(products)
      .where(
        and(
          inArray(products.id, productIds),
          eq(products.isActive, true),
          isNull(products.deletedAt)
        )
      );

    if (dbProducts.length !== productIds.length) {
      throw new Error("Uno o más productos no existen o están inactivos.");
    }

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));

    // 3. Calcular montos autoritativos en servidor
    let subtotal = 0;
    let totalCost = 0;
    const preparedLines: {
      productId: string;
      name: string;
      type: "product" | "service";
      quantity: number;
      unitCost: number;
      unitPrice: number;
      lineTotal: number;
      lineProfit: number;
    }[] = [];

    for (const [productId, quantity] of qtyByProduct.entries()) {
      const product = productMap.get(productId);
      if (!product) throw new Error("Producto no encontrado.");

      const unitPrice = round2(Number.parseFloat(product.salePrice));
      const unitCost = round4(Number.parseFloat(product.costPrice));
      const lineTotal = round2(unitPrice * quantity);
      const lineCost = round4(unitCost * quantity);
      const lineProfit = round2(lineTotal - lineCost);

      if (product.type === "product" && product.stock < quantity) {
        throw new Error(
          `Stock insuficiente para "${product.name}" (disponible: ${product.stock}, solicitado: ${quantity}).`
        );
      }

      subtotal += lineTotal;
      totalCost += lineCost;
      preparedLines.push({
        productId: product.id,
        name: product.name,
        type: product.type,
        quantity,
        unitCost,
        unitPrice,
        lineTotal,
        lineProfit,
      });
    }

    subtotal = round2(subtotal);
    const discount = round2(input.discount);
    if (discount > subtotal) {
      throw new Error("El descuento no puede superar el subtotal de la venta.");
    }

    const total = round2(subtotal - discount);
    const roundedTotalCost = round4(totalCost);
    const totalProfit = round2(total - roundedTotalCost);

    // 4. Validar pagos y vuelto en servidor
    let normalizedPayments: PosReceiptPayment[] = [];
    let cashReceived: number | null = null;
    let changeGiven: number | null = null;

    if (input.paymentMethod === "mixed") {
      if (!input.payments || input.payments.length < 2) {
        throw new Error("El pago mixto requiere al menos 2 medios de pago.");
      }

      const sumPayments = round2(
        input.payments.reduce((acc, p) => acc + round2(p.amount), 0)
      );
      if (Math.abs(sumPayments - total) >= 0.005) {
        throw new Error(
          `La suma de los pagos mixtos (S/ ${sumPayments.toFixed(2)}) debe ser igual al total (S/ ${total.toFixed(2)}).`
        );
      }

      normalizedPayments = input.payments.map((p) => ({
        method: p.method,
        amount: round2(p.amount),
      }));

      const cashPart = round2(
        normalizedPayments
          .filter((p) => p.method === "cash")
          .reduce((acc, p) => acc + p.amount, 0)
      );
      if (cashPart > 0 && typeof input.cashReceived === "number") {
        if (input.cashReceived < cashPart) {
          throw new Error(
            `El efectivo recibido (S/ ${input.cashReceived.toFixed(2)}) es menor al monto en efectivo (S/ ${cashPart.toFixed(2)}).`
          );
        }
        cashReceived = round2(input.cashReceived);
        changeGiven = round2(cashReceived - cashPart);
      }
    } else {
      if (total > 0) {
        normalizedPayments = [{ method: input.paymentMethod, amount: total }];
      }

      if (input.paymentMethod === "cash") {
        const received =
          typeof input.cashReceived === "number" ? round2(input.cashReceived) : total;
        if (received < total) {
          throw new Error(
            `El efectivo recibido (S/ ${received.toFixed(2)}) es menor al total (S/ ${total.toFixed(2)}).`
          );
        }
        cashReceived = received;
        changeGiven = round2(received - total);
      }
    }

    // 5. Descuento atómico de stock en productos físicos
    const updatedStocks = new Map<string, number>();
    for (const line of preparedLines) {
      if (line.type !== "product") continue;

      const [updated] = await tx
        .update(products)
        .set({
          stock: sql`${products.stock} - ${line.quantity}`,
          updatedAt: new Date(),
        })
        .where(and(eq(products.id, line.productId), gte(products.stock, line.quantity)))
        .returning({ stock: products.stock });

      if (!updated) {
        throw new Error(`Stock insuficiente para "${line.name}". Actualiza el carrito.`);
      }

      updatedStocks.set(line.productId, updated.stock);
    }

    // 6. Insertar venta, ítems, pagos y Kardex
    const [sale] = await tx
      .insert(sales)
      .values({
        cashRegisterId: openRegister.id,
        userId: actorUserId,
        status: "completed",
        paymentMethod: input.paymentMethod,
        subtotal: subtotal.toFixed(2),
        discount: discount.toFixed(2),
        total: total.toFixed(2),
        totalCost: roundedTotalCost.toFixed(4),
        totalProfit: totalProfit.toFixed(2),
        cashReceived: cashReceived !== null ? cashReceived.toFixed(2) : null,
        changeGiven: changeGiven !== null ? changeGiven.toFixed(2) : null,
        notes: input.notes?.trim() || null,
      })
      .returning();

    await tx.insert(saleItems).values(
      preparedLines.map((line) => ({
        saleId: sale.id,
        productId: line.productId,
        productName: line.name,
        quantity: line.quantity,
        unitCost: line.unitCost.toFixed(4),
        unitPrice: line.unitPrice.toFixed(2),
        lineTotal: line.lineTotal.toFixed(2),
        lineProfit: line.lineProfit.toFixed(2),
      }))
    );

    if (normalizedPayments.length > 0) {
      await tx.insert(salePayments).values(
        normalizedPayments.map((p) => ({
          saleId: sale.id,
          method: p.method,
          amount: p.amount.toFixed(2),
        }))
      );
    }

    const stockMovementValues = preparedLines
      .filter((line) => line.type === "product")
      .map((line) => ({
        productId: line.productId,
        userId: actorUserId,
        type: "sale" as const,
        quantityDelta: -line.quantity,
        stockAfter: updatedStocks.get(line.productId) ?? 0,
        unitCost: line.unitCost.toFixed(4),
        reason: `Venta ${formatTicketCode(sale.ticketNumber)}`,
        referenceId: sale.id,
      }));

    if (stockMovementValues.length > 0) {
      await tx.insert(stockMovements).values(stockMovementValues);
    }

    return {
      id: sale.id,
      ticketCode: formatTicketCode(sale.ticketNumber),
      status: sale.status,
      paymentMethod: sale.paymentMethod,
      subtotal,
      discount,
      total,
      cashReceived,
      changeGiven,
      cashierName: cashier?.fullName ?? "Cajero",
      createdAt: sale.createdAt,
      voidReason: null,
      items: preparedLines.map((line) => ({
        productId: line.productId,
        name: line.name,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
      })),
      payments: normalizedPayments,
    };
  });
}

export async function voidSale(input: VoidSaleInput, actorUserId: string) {
  return db.transaction(async (tx) => {
    const [sale] = await tx
      .select({
        id: sales.id,
        ticketNumber: sales.ticketNumber,
        status: sales.status,
        registerStatus: cashRegisters.status,
      })
      .from(sales)
      .innerJoin(cashRegisters, eq(sales.cashRegisterId, cashRegisters.id))
      .where(and(eq(sales.id, input.saleId), isNull(sales.deletedAt)))
      .limit(1);

    if (!sale) {
      throw new Error("Venta no encontrada.");
    }
    if (sale.status === "voided") {
      throw new Error("Esta venta ya fue anulada.");
    }
    if (sale.registerStatus !== "open") {
      throw new Error(
        "No se pueden anular ventas de una caja ya cerrada para proteger el arqueo histórico."
      );
    }

    const items = await tx
      .select({
        productId: saleItems.productId,
        quantity: saleItems.quantity,
        unitCost: saleItems.unitCost,
        productType: products.type,
      })
      .from(saleItems)
      .innerJoin(products, eq(saleItems.productId, products.id))
      .where(eq(saleItems.saleId, sale.id));

    await tx
      .update(sales)
      .set({
        status: "voided",
        voidedAt: new Date(),
        voidedById: actorUserId,
        voidReason: input.reason.trim(),
        updatedAt: new Date(),
      })
      .where(eq(sales.id, sale.id));

    for (const item of items) {
      if (item.productType !== "product") continue;

      const [restored] = await tx
        .update(products)
        .set({
          stock: sql`${products.stock} + ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(eq(products.id, item.productId))
        .returning({ stock: products.stock });

      await tx.insert(stockMovements).values({
        productId: item.productId,
        userId: actorUserId,
        type: "sale_void",
        quantityDelta: item.quantity,
        stockAfter: restored.stock,
        unitCost: item.unitCost,
        reason: `Anulación ${formatTicketCode(sale.ticketNumber)}: ${input.reason.trim()}`,
        referenceId: sale.id,
      });
    }

    return {
      id: sale.id,
      ticketCode: formatTicketCode(sale.ticketNumber),
    };
  });
}
