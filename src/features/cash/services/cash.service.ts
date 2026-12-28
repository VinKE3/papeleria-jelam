import { and, count, desc, eq, isNull, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  cashMovements,
  cashRegisters,
  salePayments,
  sales,
  users,
} from "@/db/schema";
import type {
  CloseCashRegisterInput,
  CreateCashMovementInput,
  OpenCashRegisterInput,
} from "../schemas/cash.schema";

export type CashPaymentBreakdown = {
  cash: number;
  yape: number;
  plin: number;
  transfer: number;
  card: number;
  digitalTotal: number;
  totalSales: number;
  salesCount: number;
};

export type CashMovementRecord = {
  id: string;
  type: "income" | "expense";
  category:
    | "sale"
    | "opening_addition"
    | "supplier_payment"
    | "operating_expense"
    | "owner_withdrawal"
    | "other";
  amount: number;
  description: string;
  userName: string;
  createdAt: Date;
};

export type ActiveCashRegister = {
  id: string;
  openedAt: Date;
  openedByName: string;
  openingAmount: number;
  notes: string | null;
  payments: CashPaymentBreakdown;
  manualIncomeTotal: number;
  manualExpenseTotal: number;
  expectedCash: number;
  movements: CashMovementRecord[];
};

export type ClosedCashRegisterSummary = {
  id: string;
  openedAt: Date;
  closedAt: Date | null;
  openedByName: string;
  closedByName: string | null;
  openingAmount: number;
  expectedCash: number;
  countedCash: number;
  difference: number;
  notes: string | null;
  movementsCount: number;
};

export type CashOverview = {
  activeRegister: ActiveCashRegister | null;
  history: ClosedCashRegisterSummary[];
};

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

type DbExecutor = Pick<typeof db, "select">;

async function computeRegisterTotals(
  executor: DbExecutor,
  registerId: string,
  openingAmount: number
): Promise<{
  payments: CashPaymentBreakdown;
  manualIncomeTotal: number;
  manualExpenseTotal: number;
  expectedCash: number;
  movements: CashMovementRecord[];
}> {
  const [paymentRows, completedSalesRows, movementRows] = await Promise.all([
    executor
      .select({
        method: salePayments.method,
        amount: salePayments.amount,
      })
      .from(salePayments)
      .innerJoin(sales, eq(salePayments.saleId, sales.id))
      .where(
        and(
          eq(sales.cashRegisterId, registerId),
          eq(sales.status, "completed"),
          isNull(sales.deletedAt)
        )
      ),
    executor
      .select({ value: count() })
      .from(sales)
      .where(
        and(
          eq(sales.cashRegisterId, registerId),
          eq(sales.status, "completed"),
          isNull(sales.deletedAt)
        )
      ),
    executor
      .select({
        id: cashMovements.id,
        type: cashMovements.type,
        category: cashMovements.category,
        amount: cashMovements.amount,
        description: cashMovements.description,
        createdAt: cashMovements.createdAt,
        userName: users.fullName,
      })
      .from(cashMovements)
      .leftJoin(users, eq(cashMovements.userId, users.id))
      .where(
        and(
          eq(cashMovements.cashRegisterId, registerId),
          isNull(cashMovements.deletedAt),
          ne(cashMovements.category, "sale")
        )
      )
      .orderBy(desc(cashMovements.createdAt)),
  ]);

  let cash = 0;
  let yape = 0;
  let plin = 0;
  let transfer = 0;
  let card = 0;

  for (const row of paymentRows) {
    const amount = Number.parseFloat(row.amount);
    if (!Number.isFinite(amount)) continue;
    switch (row.method) {
      case "cash":
        cash += amount;
        break;
      case "yape":
        yape += amount;
        break;
      case "plin":
        plin += amount;
        break;
      case "transfer":
        transfer += amount;
        break;
      case "card":
        card += amount;
        break;
      default:
        break;
    }
  }

  let manualIncomeTotal = 0;
  let manualExpenseTotal = 0;

  const movements: CashMovementRecord[] = movementRows.map((row) => {
    const amount = Number.parseFloat(row.amount);
    if (row.type === "income") {
      manualIncomeTotal += amount;
    } else {
      manualExpenseTotal += amount;
    }

    return {
      id: row.id,
      type: row.type,
      category: row.category,
      amount: round2(amount),
      description: row.description,
      userName: row.userName ?? "Usuario",
      createdAt: row.createdAt,
    };
  });

  const roundedCash = round2(cash);
  const roundedYape = round2(yape);
  const roundedPlin = round2(plin);
  const roundedTransfer = round2(transfer);
  const roundedCard = round2(card);
  const digitalTotal = round2(roundedYape + roundedPlin + roundedTransfer + roundedCard);
  const totalSales = round2(roundedCash + digitalTotal);
  const roundedIncome = round2(manualIncomeTotal);
  const roundedExpense = round2(manualExpenseTotal);
  const expectedCash = round2(openingAmount + roundedCash + roundedIncome - roundedExpense);

  return {
    payments: {
      cash: roundedCash,
      yape: roundedYape,
      plin: roundedPlin,
      transfer: roundedTransfer,
      card: roundedCard,
      digitalTotal,
      totalSales,
      salesCount: Number(completedSalesRows[0]?.value ?? 0),
    },
    manualIncomeTotal: roundedIncome,
    manualExpenseTotal: roundedExpense,
    expectedCash,
    movements,
  };
}

export async function getCashOverview(): Promise<CashOverview> {
  const openedByUser = alias(users, "opened_by_user");
  const closedByUser = alias(users, "closed_by_user");

  const [[openRow], closedRows] = await Promise.all([
    db
      .select({
        id: cashRegisters.id,
        openedAt: cashRegisters.openedAt,
        openingAmount: cashRegisters.openingAmount,
        notes: cashRegisters.notes,
        openedByName: openedByUser.fullName,
      })
      .from(cashRegisters)
      .leftJoin(openedByUser, eq(cashRegisters.openedById, openedByUser.id))
      .where(and(eq(cashRegisters.status, "open"), isNull(cashRegisters.deletedAt)))
      .orderBy(desc(cashRegisters.openedAt))
      .limit(1),
    db
      .select({
        id: cashRegisters.id,
        openedAt: cashRegisters.openedAt,
        closedAt: cashRegisters.closedAt,
        openingAmount: cashRegisters.openingAmount,
        expectedCash: cashRegisters.expectedCash,
        countedCash: cashRegisters.countedCash,
        difference: cashRegisters.difference,
        notes: cashRegisters.notes,
        openedByName: openedByUser.fullName,
        closedByName: closedByUser.fullName,
        movementsCount: count(cashMovements.id),
      })
      .from(cashRegisters)
      .leftJoin(openedByUser, eq(cashRegisters.openedById, openedByUser.id))
      .leftJoin(closedByUser, eq(cashRegisters.closedById, closedByUser.id))
      .leftJoin(
        cashMovements,
        and(
          eq(cashMovements.cashRegisterId, cashRegisters.id),
          isNull(cashMovements.deletedAt),
          ne(cashMovements.category, "sale")
        )
      )
      .where(and(eq(cashRegisters.status, "closed"), isNull(cashRegisters.deletedAt)))
      .groupBy(cashRegisters.id, openedByUser.fullName, closedByUser.fullName)
      .orderBy(desc(cashRegisters.closedAt))
      .limit(200),
  ]);

  let activeRegister: ActiveCashRegister | null = null;
  if (openRow) {
    const openingAmount = round2(Number.parseFloat(openRow.openingAmount));
    const computed = await computeRegisterTotals(db, openRow.id, openingAmount);
    activeRegister = {
      id: openRow.id,
      openedAt: openRow.openedAt,
      openedByName: openRow.openedByName ?? "Usuario",
      openingAmount,
      notes: openRow.notes,
      ...computed,
    };
  }

  const history: ClosedCashRegisterSummary[] = closedRows.map((row) => ({
    id: row.id,
    openedAt: row.openedAt,
    closedAt: row.closedAt,
    openedByName: row.openedByName ?? "Usuario",
    closedByName: row.closedByName ?? null,
    openingAmount: round2(Number.parseFloat(row.openingAmount)),
    expectedCash: round2(Number.parseFloat(row.expectedCash ?? "0")),
    countedCash: round2(Number.parseFloat(row.countedCash ?? "0")),
    difference: round2(Number.parseFloat(row.difference ?? "0")),
    notes: row.notes,
    movementsCount: Number(row.movementsCount),
  }));

  return { activeRegister, history };
}

export async function openCashRegister(
  input: OpenCashRegisterInput,
  actorUserId: string
) {
  return db.transaction(async (tx) => {
    const [existingOpen] = await tx
      .select({ id: cashRegisters.id })
      .from(cashRegisters)
      .where(and(eq(cashRegisters.status, "open"), isNull(cashRegisters.deletedAt)))
      .limit(1);

    if (existingOpen) {
      throw new Error("Ya existe una caja chica abierta. Ciérrala antes de abrir otra.");
    }

    const [created] = await tx
      .insert(cashRegisters)
      .values({
        openedById: actorUserId,
        status: "open",
        openingAmount: round2(input.openingAmount).toFixed(2),
        notes: input.notes.trim() || null,
      })
      .returning({
        id: cashRegisters.id,
        openingAmount: cashRegisters.openingAmount,
        openedAt: cashRegisters.openedAt,
      });

    return {
      ...created,
      openingAmount: round2(Number.parseFloat(created.openingAmount)),
    };
  });
}

export async function addCashMovement(
  input: CreateCashMovementInput,
  actorUserId: string
) {
  return db.transaction(async (tx) => {
    const [openRegister] = await tx
      .select({
        id: cashRegisters.id,
        openingAmount: cashRegisters.openingAmount,
      })
      .from(cashRegisters)
      .where(and(eq(cashRegisters.status, "open"), isNull(cashRegisters.deletedAt)))
      .limit(1);

    if (!openRegister) {
      throw new Error("No hay una caja chica abierta. Abre el turno primero.");
    }

    const amount = round2(input.amount);
    if (input.type === "expense") {
      const openingAmount = round2(Number.parseFloat(openRegister.openingAmount));
      const { expectedCash } = await computeRegisterTotals(
        tx,
        openRegister.id,
        openingAmount
      );
      if (amount > expectedCash) {
        throw new Error(
          `El egreso (S/ ${amount.toFixed(2)}) supera el efectivo disponible en caja (S/ ${expectedCash.toFixed(2)}).`
        );
      }
    }

    const [created] = await tx
      .insert(cashMovements)
      .values({
        cashRegisterId: openRegister.id,
        userId: actorUserId,
        type: input.type,
        category: input.category,
        amount: amount.toFixed(2),
        description: input.description.trim(),
      })
      .returning({
        id: cashMovements.id,
        type: cashMovements.type,
        amount: cashMovements.amount,
      });

    return {
      ...created,
      amount: round2(Number.parseFloat(created.amount)),
    };
  });
}

export async function deleteCashMovement(movementId: string) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        id: cashMovements.id,
        category: cashMovements.category,
        registerStatus: cashRegisters.status,
      })
      .from(cashMovements)
      .innerJoin(cashRegisters, eq(cashMovements.cashRegisterId, cashRegisters.id))
      .where(and(eq(cashMovements.id, movementId), isNull(cashMovements.deletedAt)))
      .limit(1);

    if (!row) {
      throw new Error("Movimiento no encontrado.");
    }
    if (row.registerStatus !== "open") {
      throw new Error("Solo se pueden eliminar movimientos de una caja todavía abierta.");
    }
    if (row.category === "sale") {
      throw new Error("Los movimientos de venta no pueden eliminarse manualmente.");
    }

    await tx
      .update(cashMovements)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(cashMovements.id, movementId));

    return { id: row.id };
  });
}

export async function closeCashRegister(
  input: CloseCashRegisterInput,
  actorUserId: string
) {
  return db.transaction(async (tx) => {
    const [register] = await tx
      .select({
        id: cashRegisters.id,
        status: cashRegisters.status,
        openingAmount: cashRegisters.openingAmount,
        notes: cashRegisters.notes,
      })
      .from(cashRegisters)
      .where(and(eq(cashRegisters.id, input.cashRegisterId), isNull(cashRegisters.deletedAt)))
      .limit(1);

    if (!register) {
      throw new Error("Caja chica no encontrada.");
    }
    if (register.status !== "open") {
      throw new Error("Esta caja chica ya fue cerrada.");
    }

    const openingAmount = round2(Number.parseFloat(register.openingAmount));
    const { expectedCash } = await computeRegisterTotals(tx, register.id, openingAmount);
    const countedCash = round2(input.countedCash);
    const difference = round2(countedCash - expectedCash);

    const closingNote = input.notes.trim();
    const combinedNotes = [register.notes, closingNote ? `Cierre: ${closingNote}` : ""]
      .filter(Boolean)
      .join(" | ");

    const [closed] = await tx
      .update(cashRegisters)
      .set({
        status: "closed",
        closedById: actorUserId,
        closedAt: new Date(),
        expectedCash: expectedCash.toFixed(2),
        countedCash: countedCash.toFixed(2),
        difference: difference.toFixed(2),
        notes: combinedNotes || null,
        updatedAt: new Date(),
      })
      .where(eq(cashRegisters.id, register.id))
      .returning({
        id: cashRegisters.id,
        expectedCash: cashRegisters.expectedCash,
        countedCash: cashRegisters.countedCash,
        difference: cashRegisters.difference,
      });

    return {
      id: closed.id,
      expectedCash,
      countedCash,
      difference,
    };
  });
}
