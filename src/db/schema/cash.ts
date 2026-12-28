import { index, numeric, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { auditColumns } from "./_helpers";
import {
  cashMovementCategoryEnum,
  cashMovementTypeEnum,
  cashRegisterStatusEnum,
} from "./enums";
import { users } from "./users";

export const cashRegisters = pgTable(
  "cash_registers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    openedById: uuid("opened_by_id")
      .notNull()
      .references(() => users.id),
    closedById: uuid("closed_by_id").references(() => users.id),
    status: cashRegisterStatusEnum("status").default("open").notNull(),
    openingAmount: numeric("opening_amount", { precision: 12, scale: 2 }).notNull(),
    expectedCash: numeric("expected_cash", { precision: 12, scale: 2 }),
    countedCash: numeric("counted_cash", { precision: 12, scale: 2 }),
    difference: numeric("difference", { precision: 12, scale: 2 }),
    notes: text("notes"),
    openedAt: timestamp("opened_at", { withTimezone: true }).defaultNow().notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    ...auditColumns,
  },
  (table) => [index("cash_registers_status_idx").on(table.status)]
);

export const cashMovements = pgTable(
  "cash_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cashRegisterId: uuid("cash_register_id")
      .notNull()
      .references(() => cashRegisters.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    type: cashMovementTypeEnum("type").notNull(),
    category: cashMovementCategoryEnum("category").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    description: text("description").notNull(),
    referenceId: uuid("reference_id"),
    ...auditColumns,
  },
  (table) => [index("cash_movements_register_idx").on(table.cashRegisterId)]
);

export type CashRegister = typeof cashRegisters.$inferSelect;
export type NewCashRegister = typeof cashRegisters.$inferInsert;
export type CashMovement = typeof cashMovements.$inferSelect;
export type NewCashMovement = typeof cashMovements.$inferInsert;
