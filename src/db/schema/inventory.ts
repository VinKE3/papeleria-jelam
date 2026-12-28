import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { auditColumns } from "./_helpers";
import { cashRegisters } from "./cash";
import { products } from "./catalog";
import { stockMovementTypeEnum } from "./enums";
import { users } from "./users";

export const purchases = pgTable(
  "purchases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    supplierName: varchar("supplier_name", { length: 140 }).notNull(),
    documentNumber: varchar("document_number", { length: 60 }),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
    paidFromCashRegister: boolean("paid_from_cash_register").default(false).notNull(),
    cashRegisterId: uuid("cash_register_id").references(() => cashRegisters.id),
    notes: text("notes"),
    purchasedAt: timestamp("purchased_at", { withTimezone: true }).defaultNow().notNull(),
    ...auditColumns,
  },
  (table) => [index("purchases_purchased_at_idx").on(table.purchasedAt)]
);

export const purchaseItems = pgTable(
  "purchase_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    purchaseId: uuid("purchase_id")
      .notNull()
      .references(() => purchases.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    quantityUnits: integer("quantity_units").notNull(),
    unitCost: numeric("unit_cost", { precision: 12, scale: 4 }).notNull(),
    lineTotal: numeric("line_total", { precision: 12, scale: 2 }).notNull(),
  },
  (table) => [index("purchase_items_purchase_idx").on(table.purchaseId)]
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    type: stockMovementTypeEnum("type").notNull(),
    quantityDelta: integer("quantity_delta").notNull(),
    stockAfter: integer("stock_after").notNull(),
    unitCost: numeric("unit_cost", { precision: 12, scale: 4 }),
    reason: text("reason"),
    referenceId: uuid("reference_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("stock_movements_product_idx").on(table.productId),
    index("stock_movements_created_at_idx").on(table.createdAt),
  ]
);

export type Purchase = typeof purchases.$inferSelect;
export type PurchaseItem = typeof purchaseItems.$inferSelect;
export type StockMovement = typeof stockMovements.$inferSelect;
