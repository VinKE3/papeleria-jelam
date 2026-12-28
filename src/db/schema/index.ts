import { relations } from "drizzle-orm";
import { cashMovements, cashRegisters } from "./cash";
import { categories, products } from "./catalog";
import { purchaseItems, purchases, stockMovements } from "./inventory";
import { saleItems, salePayments, sales } from "./sales";
import { users } from "./users";

export * from "./enums";
export * from "./users";
export * from "./catalog";
export * from "./cash";
export * from "./sales";
export * from "./inventory";

export const usersRelations = relations(users, ({ many }) => ({
  openedRegisters: many(cashRegisters, { relationName: "openedBy" }),
  closedRegisters: many(cashRegisters, { relationName: "closedBy" }),
  cashMovements: many(cashMovements),
  sales: many(sales, { relationName: "saleCashier" }),
  purchases: many(purchases),
  stockMovements: many(stockMovements),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  saleItems: many(saleItems),
  purchaseItems: many(purchaseItems),
  stockMovements: many(stockMovements),
}));

export const cashRegistersRelations = relations(cashRegisters, ({ one, many }) => ({
  openedBy: one(users, {
    fields: [cashRegisters.openedById],
    references: [users.id],
    relationName: "openedBy",
  }),
  closedBy: one(users, {
    fields: [cashRegisters.closedById],
    references: [users.id],
    relationName: "closedBy",
  }),
  movements: many(cashMovements),
  sales: many(sales),
}));

export const cashMovementsRelations = relations(cashMovements, ({ one }) => ({
  cashRegister: one(cashRegisters, {
    fields: [cashMovements.cashRegisterId],
    references: [cashRegisters.id],
  }),
  user: one(users, {
    fields: [cashMovements.userId],
    references: [users.id],
  }),
}));

export const salesRelations = relations(sales, ({ one, many }) => ({
  cashRegister: one(cashRegisters, {
    fields: [sales.cashRegisterId],
    references: [cashRegisters.id],
  }),
  user: one(users, {
    fields: [sales.userId],
    references: [users.id],
    relationName: "saleCashier",
  }),
  items: many(saleItems),
  payments: many(salePayments),
}));

export const salePaymentsRelations = relations(salePayments, ({ one }) => ({
  sale: one(sales, {
    fields: [salePayments.saleId],
    references: [sales.id],
  }),
}));

export const saleItemsRelations = relations(saleItems, ({ one }) => ({
  sale: one(sales, {
    fields: [saleItems.saleId],
    references: [sales.id],
  }),
  product: one(products, {
    fields: [saleItems.productId],
    references: [products.id],
  }),
}));

export const purchasesRelations = relations(purchases, ({ one, many }) => ({
  user: one(users, {
    fields: [purchases.userId],
    references: [users.id],
  }),
  cashRegister: one(cashRegisters, {
    fields: [purchases.cashRegisterId],
    references: [cashRegisters.id],
  }),
  items: many(purchaseItems),
}));

export const purchaseItemsRelations = relations(purchaseItems, ({ one }) => ({
  purchase: one(purchases, {
    fields: [purchaseItems.purchaseId],
    references: [purchases.id],
  }),
  product: one(products, {
    fields: [purchaseItems.productId],
    references: [products.id],
  }),
}));

export const stockMovementsRelations = relations(stockMovements, ({ one }) => ({
  product: one(products, {
    fields: [stockMovements.productId],
    references: [products.id],
  }),
  user: one(users, {
    fields: [stockMovements.userId],
    references: [users.id],
  }),
}));
