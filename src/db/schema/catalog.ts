import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  text,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { auditColumns } from "./_helpers";
import { productTypeEnum } from "./enums";

export const categories = pgTable("categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 80 }).notNull().unique(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  description: text("description"),
  sortOrder: integer("sort_order").default(0).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  ...auditColumns,
});

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    name: varchar("name", { length: 160 }).notNull(),
    sku: varchar("sku", { length: 60 }).notNull().unique(),
    barcode: varchar("barcode", { length: 64 }).unique(),
    type: productTypeEnum("type").default("product").notNull(),
    unitLabel: varchar("unit_label", { length: 40 }).default("unidad").notNull(),
    costPrice: numeric("cost_price", { precision: 12, scale: 4 }).default("0").notNull(),
    salePrice: numeric("sale_price", { precision: 12, scale: 2 }).default("0").notNull(),
    stock: integer("stock").default(0).notNull(),
    minStock: integer("min_stock").default(5).notNull(),
    isQuickAccess: boolean("is_quick_access").default(false).notNull(),
    imageUrl: text("image_url"),
    isActive: boolean("is_active").default(true).notNull(),
    ...auditColumns,
  },
  (table) => [
    index("products_barcode_idx").on(table.barcode),
    index("products_category_idx").on(table.categoryId),
    index("products_quick_access_idx").on(table.isQuickAccess),
  ]
);

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
