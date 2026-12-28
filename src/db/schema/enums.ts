import { pgEnum } from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["super_admin", "admin", "user"]);

export const productTypeEnum = pgEnum("product_type", ["product", "service"]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "cash",
  "yape",
  "plin",
  "transfer",
  "card",
  "mixed",
]);

export const cashRegisterStatusEnum = pgEnum("cash_register_status", ["open", "closed"]);

export const cashMovementTypeEnum = pgEnum("cash_movement_type", ["income", "expense"]);

export const cashMovementCategoryEnum = pgEnum("cash_movement_category", [
  "sale",
  "opening_addition",
  "supplier_payment",
  "operating_expense",
  "owner_withdrawal",
  "other",
]);

export const stockMovementTypeEnum = pgEnum("stock_movement_type", [
  "purchase",
  "sale",
  "adjustment_in",
  "adjustment_out",
  "waste",
  "sale_void",
]);

export const saleStatusEnum = pgEnum("sale_status", ["completed", "voided"]);
