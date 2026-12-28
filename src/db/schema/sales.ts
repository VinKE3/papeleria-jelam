import {
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { auditColumns } from "./_helpers";
import { cashRegisters } from "./cash";
import { products } from "./catalog";
import { paymentMethodEnum, saleStatusEnum } from "./enums";
import { users } from "./users";

export const sales = pgTable(
  "sales",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ticketNumber: serial("ticket_number").notNull(),
    cashRegisterId: uuid("cash_register_id")
      .notNull()
      .references(() => cashRegisters.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    status: saleStatusEnum("status").default("completed").notNull(),
    paymentMethod: paymentMethodEnum("payment_method").notNull(),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull(),
    discount: numeric("discount", { precision: 12, scale: 2 }).default("0").notNull(),
    total: numeric("total", { precision: 12, scale: 2 }).notNull(),
    totalCost: numeric("total_cost", { precision: 12, scale: 4 }).default("0").notNull(),
    totalProfit: numeric("total_profit", { precision: 12, scale: 2 }).default("0").notNull(),
    cashReceived: numeric("cash_received", { precision: 12, scale: 2 }),
    changeGiven: numeric("change_given", { precision: 12, scale: 2 }),
    notes: text("notes"),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedById: uuid("voided_by_id").references(() => users.id),
    voidReason: text("void_reason"),
    ...auditColumns,
  },
  (table) => [
    index("sales_cash_register_idx").on(table.cashRegisterId),
    index("sales_created_at_idx").on(table.createdAt),
    index("sales_status_idx").on(table.status),
  ]
);

export const salePayments = pgTable(
  "sale_payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    method: paymentMethodEnum("method").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("sale_payments_sale_idx").on(table.saleId)]
);

export const saleItems = pgTable(
  "sale_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    productName: varchar("product_name", { length: 160 }).notNull(),
    quantity: integer("quantity").notNull(),
    unitCost: numeric("unit_cost", { precision: 12, scale: 4 }).notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    lineTotal: numeric("line_total", { precision: 12, scale: 2 }).notNull(),
    lineProfit: numeric("line_profit", { precision: 12, scale: 2 }).notNull(),
  },
  (table) => [
    index("sale_items_sale_idx").on(table.saleId),
    index("sale_items_product_idx").on(table.productId),
  ]
);

export type Sale = typeof sales.$inferSelect;
export type NewSale = typeof sales.$inferInsert;
export type SalePayment = typeof salePayments.$inferSelect;
export type SaleItem = typeof saleItems.$inferSelect;
