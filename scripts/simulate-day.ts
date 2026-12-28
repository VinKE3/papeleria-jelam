import "./_load-env";

import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  cashMovements,
  cashRegisters,
  categories,
  products,
  purchases,
  salePayments,
  sales,
  stockMovements,
  users,
} from "@/db/schema";
import { createUser } from "@/features/users/services/users.service";
import { createProduct } from "@/features/products/services/products.service";
import {
  addCashMovement,
  closeCashRegister,
  getCashOverview,
  openCashRegister,
} from "@/features/cash/services/cash.service";
import { createSale, voidSale } from "@/features/pos/services/pos.service";
import {
  createPurchase,
  createStockAdjustment,
} from "@/features/purchases/services/purchases.service";
import { formatPEN } from "@/lib/format";

function lima(isoLocal: string): Date {
  return new Date(`${isoLocal}-05:00`);
}

type SeedProductDef = {
  key: string;
  categorySlug: string;
  name: string;
  sku?: string;
  barcode?: string;
  type: "product" | "service";
  unitLabel: string;
  costPrice: number;
  salePrice: number;
  stock: number;
  minStock: number;
  isQuickAccess: boolean;
};

const SIM_PRODUCTS: SeedProductDef[] = [
  // Servicios extra
  {
    key: "anillado",
    categorySlug: "copias-impresiones",
    name: "Anillado Espiral A4",
    sku: "JEL-SRV-04",
    type: "service",
    unitLabel: "servicio",
    costPrice: 1.4,
    salePrice: 5.0,
    stock: 0,
    minStock: 0,
    isQuickAccess: true,
  },
  {
    key: "plastificado",
    categorySlug: "copias-impresiones",
    name: "Plastificado A4",
    sku: "JEL-SRV-05",
    type: "service",
    unitLabel: "hoja",
    costPrice: 0.9,
    salePrice: 3.0,
    stock: 0,
    minStock: 0,
    isQuickAccess: true,
  },
  // Bebidas (con código de barras de fábrica)
  {
    key: "cocacola",
    categorySlug: "bebidas",
    name: "Coca-Cola 500ml",
    barcode: "7750182001014",
    type: "product",
    unitLabel: "botella",
    costPrice: 2.3,
    salePrice: 3.5,
    stock: 18,
    minStock: 6,
    isQuickAccess: false,
  },
  {
    key: "incakola",
    categorySlug: "bebidas",
    name: "Inca Kola 500ml",
    barcode: "7750182001021",
    type: "product",
    unitLabel: "botella",
    costPrice: 2.3,
    salePrice: 3.5,
    stock: 20,
    minStock: 6,
    isQuickAccess: false,
  },
  {
    key: "sanluis",
    categorySlug: "bebidas",
    name: "Agua San Luis 625ml",
    barcode: "7750182002011",
    type: "product",
    unitLabel: "botella",
    costPrice: 1.1,
    salePrice: 2.0,
    stock: 24,
    minStock: 6,
    isQuickAccess: false,
  },
  // Golosinas (con y sin código de barras)
  {
    key: "lays",
    categorySlug: "golosinas",
    name: "Papas Lay's Clásicas 36g",
    barcode: "7750243045123",
    type: "product",
    unitLabel: "bolsa",
    costPrice: 1.6,
    salePrice: 2.5,
    stock: 22,
    minStock: 5,
    isQuickAccess: false,
  },
  {
    key: "oreo",
    categorySlug: "golosinas",
    name: "Galleta Oreo Original 36g",
    barcode: "7622210815019",
    type: "product",
    unitLabel: "paquete",
    costPrice: 0.95,
    salePrice: 1.5,
    stock: 28,
    minStock: 8,
    isQuickAccess: false,
  },
  {
    key: "sublime",
    categorySlug: "golosinas",
    name: "Chocolate Sublime Clásico",
    barcode: "7750243001013",
    type: "product",
    unitLabel: "unidad",
    costPrice: 1.55,
    salePrice: 2.5,
    stock: 25,
    minStock: 6,
    isQuickAccess: false,
  },
  {
    key: "globopop",
    categorySlug: "golosinas",
    name: "Chupetín Globopop",
    type: "product",
    unitLabel: "unidad",
    costPrice: 0.45,
    salePrice: 1.0,
    stock: 50,
    minStock: 10,
    isQuickAccess: true,
  },
  // Útiles escolares
  {
    key: "stanford",
    categorySlug: "utiles-escolares",
    name: "Cuaderno Stanford A4 Cuadriculado",
    barcode: "7751234000018",
    type: "product",
    unitLabel: "unidad",
    costPrice: 5.8,
    salePrice: 10.0,
    stock: 15,
    minStock: 5,
    isQuickAccess: false,
  },
  {
    key: "pilot",
    categorySlug: "utiles-escolares",
    name: "Lapicero Pilot G2 Negro",
    barcode: "4902505163111",
    type: "product",
    unitLabel: "unidad",
    costPrice: 3.1,
    salePrice: 5.5,
    stock: 18,
    minStock: 5,
    isQuickAccess: false,
  },
  {
    key: "faber_lap",
    categorySlug: "utiles-escolares",
    name: "Lapicero Faber-Castell Azul",
    barcode: "7754111001012",
    type: "product",
    unitLabel: "unidad",
    costPrice: 0.65,
    salePrice: 1.5,
    stock: 30,
    minStock: 10,
    isQuickAccess: false,
  },
  {
    key: "colores24",
    categorySlug: "utiles-escolares",
    name: "Colores Faber-Castell x24",
    barcode: "7754111024011",
    type: "product",
    unitLabel: "caja",
    costPrice: 14.5,
    salePrice: 24.0,
    stock: 10,
    minStock: 3,
    isQuickAccess: false,
  },
  {
    key: "silicona",
    categorySlug: "utiles-escolares",
    name: "Silicona Líquida 100ml",
    barcode: "7758888000109",
    type: "product",
    unitLabel: "frasco",
    costPrice: 1.9,
    salePrice: 3.5,
    stock: 4, // Stock bajo (min 5) -> alerta!
    minStock: 5,
    isQuickAccess: false,
  },
  {
    key: "folder",
    categorySlug: "utiles-escolares",
    name: "Folder Manila A4",
    type: "product",
    unitLabel: "unidad",
    costPrice: 0.45,
    salePrice: 1.0,
    stock: 40,
    minStock: 10,
    isQuickAccess: true,
  },
  {
    key: "plumon",
    categorySlug: "utiles-escolares",
    name: "Plumón Indeleble Jumbo Negro",
    barcode: "7754111099019",
    type: "product",
    unitLabel: "unidad",
    costPrice: 3.8,
    salePrice: 6.5,
    stock: 12, // Sin rotación (no se vende)
    minStock: 4,
    isQuickAccess: false,
  },
  // Afiches y láminas (sin código)
  {
    key: "cartulina",
    categorySlug: "afiches-laminas",
    name: "Cartulina Escolar Colores",
    type: "product",
    unitLabel: "pliego",
    costPrice: 0.7,
    salePrice: 1.5,
    stock: 35,
    minStock: 8,
    isQuickAccess: true,
  },
  {
    key: "papelote",
    categorySlug: "afiches-laminas",
    name: "Papelote Cuadriculado",
    type: "product",
    unitLabel: "unidad",
    costPrice: 0.35,
    salePrice: 1.0,
    stock: 45,
    minStock: 10,
    isQuickAccess: false,
  },
  {
    key: "afiche",
    categorySlug: "afiches-laminas",
    name: "Afiche Educativo Laminado",
    type: "product",
    unitLabel: "unidad",
    costPrice: 1.2,
    salePrice: 3.0,
    stock: 16,
    minStock: 5,
    isQuickAccess: false,
  },
  // Juguetes
  {
    key: "carrito",
    categorySlug: "juguetes",
    name: "Carrito de Juguete Metálico",
    type: "product",
    unitLabel: "unidad",
    costPrice: 12.5,
    salePrice: 22.0,
    stock: 8,
    minStock: 3,
    isQuickAccess: false,
  },
  {
    key: "pelota",
    categorySlug: "juguetes",
    name: "Pelota Infantil PVC",
    type: "product",
    unitLabel: "unidad",
    costPrice: 16.0,
    salePrice: 28.0,
    stock: 6,
    minStock: 2,
    isQuickAccess: false,
  },
  {
    key: "rompecabezas",
    categorySlug: "juguetes",
    name: "Rompecabezas 100 piezas",
    barcode: "7759555001007",
    type: "product",
    unitLabel: "caja",
    costPrice: 11.0,
    salePrice: 20.0,
    stock: 7, // Sin rotación (no se vende)
    minStock: 2,
    isQuickAccess: false,
  },
  // Bazar y varios
  {
    key: "cinta",
    categorySlug: "bazar-varios",
    name: "Cinta Adhesiva Transparente",
    barcode: "7753333000501",
    type: "product",
    unitLabel: "rollo",
    costPrice: 1.3,
    salePrice: 2.5,
    stock: 3, // Stock bajo (min 6) -> alerta!
    minStock: 6,
    isQuickAccess: false,
  },
  {
    key: "bolsa_regalo",
    categorySlug: "bazar-varios",
    name: "Bolsa de Regalo Mediana",
    type: "product",
    unitLabel: "unidad",
    costPrice: 1.4,
    salePrice: 3.5,
    stock: 15,
    minStock: 5,
    isQuickAccess: false,
  },
];

async function setSaleTimestamp(saleId: string, when: Date) {
  await db.update(sales).set({ createdAt: when, updatedAt: when }).where(eq(sales.id, saleId));
  await db.update(salePayments).set({ createdAt: when }).where(eq(salePayments.saleId, saleId));
  await db
    .update(stockMovements)
    .set({ createdAt: when })
    .where(eq(stockMovements.referenceId, saleId));
}

async function ensureUser(
  username: string,
  fullName: string,
  role: "admin" | "user"
): Promise<string> {
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  if (existing) return existing.id;

  const created = await createUser({
    username,
    fullName,
    role,
    password: "Jelam2026!",
  });
  return created.id;
}

async function main() {
  console.log("\n🎬 Iniciando simulación completa de Papelería JELAM (28/12/2026)...\n");

  // Prevenir doble ejecución
  const [existingSale] = await db.select({ id: sales.id }).from(sales).limit(1);
  if (existingSale) {
    console.log(
      "⚠ Ya existen ventas registradas en Supabase. Para no duplicar datos, la simulación se detuvo."
    );
    process.exit(0);
  }

  const [adminUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, "admin"))
    .limit(1);
  if (!adminUser) {
    throw new Error("No se encontró el usuario 'admin'. Ejecuta primero npm run db:seed.");
  }

  // 1. Equipo de Papelería JELAM
  const jorgeId = await ensureUser("tio.jorge", "Jorge (Dueño)", "admin");
  const luciaId = await ensureUser("hija.lucia", "Lucía (Cajera)", "user");
  const camilaId = await ensureUser("sobrina.camila", "Camila (Cajera)", "user");
  console.log("✓ Equipo listo: tio.jorge (Dueño), hija.lucia y sobrina.camila (Cajeras).");

  // 2. Categorías existentes
  const catRows = await db
    .select({ id: categories.id, slug: categories.slug })
    .from(categories)
    .where(isNull(categories.deletedAt));
  const catMap = new Map(catRows.map((c) => [c.slug, c.id]));

  // 3. Productos y servicios (incluye los 3 servicios del seed)
  const productMap = new Map<string, string>();
  const existingProds = await db
    .select({ id: products.id, sku: products.sku, name: products.name })
    .from(products)
    .where(isNull(products.deletedAt));
  for (const p of existingProds) {
    if (p.sku === "JEL-SRV-01") productMap.set("copia_bn", p.id);
    if (p.sku === "JEL-SRV-02") productMap.set("copia_color", p.id);
    if (p.sku === "JEL-SRV-03") productMap.set("impresion_bn", p.id);
  }

  const existingByName = new Map(existingProds.map((p) => [p.name, p.id]));
  for (const def of SIM_PRODUCTS) {
    const found = existingByName.get(def.name);
    if (found) {
      productMap.set(def.key, found);
      continue;
    }

    const created = await createProduct(
      {
        name: def.name,
        categoryId: catMap.get(def.categorySlug) ?? "",
        sku: def.sku ?? "",
        barcode: def.barcode ?? "",
        type: def.type,
        unitLabel: def.unitLabel,
        costPrice: def.costPrice,
        salePrice: def.salePrice,
        stock: def.stock,
        minStock: def.minStock,
        isQuickAccess: def.isQuickAccess,
      },
      jorgeId
    );
    productMap.set(def.key, created.id);
    await db
      .update(stockMovements)
      .set({ createdAt: lima("2026-12-27T07:50:00") })
      .where(eq(stockMovements.productId, created.id));
  }
  console.log(`✓ Catálogo completo listo (${productMap.size} productos y servicios).`);

  const pid = (key: string): string => {
    const id = productMap.get(key);
    if (!id) throw new Error(`Producto faltante en simulación: ${key}`);
    return id;
  };

  // 4. JORNADA DE AYER (27/12/2026) — CERRADA para historial y gráfico semanal
  const yesterdayReg = await openCashRegister(
    { openingAmount: 100, notes: "Sencillo inicial domingo 27" },
    jorgeId
  );
  await db
    .update(cashRegisters)
    .set({ openedAt: lima("2026-12-27T08:15:00"), createdAt: lima("2026-12-27T08:15:00") })
    .where(eq(cashRegisters.id, yesterdayReg.id));

  const ySales = [
    {
      at: "2026-12-27T09:30:00",
      userId: jorgeId,
      method: "cash" as const,
      cashReceived: 20,
      items: [
        { productId: pid("copia_bn"), quantity: 15 },
        { productId: pid("stanford"), quantity: 1 },
        { productId: pid("faber_lap"), quantity: 2 },
      ],
    },
    {
      at: "2026-12-27T12:10:00",
      userId: luciaId,
      method: "yape" as const,
      items: [
        { productId: pid("cocacola"), quantity: 2 },
        { productId: pid("lays"), quantity: 2 },
        { productId: pid("oreo"), quantity: 2 },
      ],
    },
    {
      at: "2026-12-27T15:45:00",
      userId: camilaId,
      method: "plin" as const,
      items: [
        { productId: pid("carrito"), quantity: 1 },
        { productId: pid("bolsa_regalo"), quantity: 1 },
      ],
    },
    {
      at: "2026-12-27T18:20:00",
      userId: jorgeId,
      method: "card" as const,
      items: [
        { productId: pid("colores24"), quantity: 1 },
        { productId: pid("anillado"), quantity: 2 },
      ],
    },
  ];

  for (const s of ySales) {
    const created = await createSale(
      {
        items: s.items,
        discount: 0,
        paymentMethod: s.method,
        cashReceived: s.cashReceived,
      },
      s.userId
    );
    await setSaleTimestamp(created.id, lima(s.at));
  }

  const yExp = await addCashMovement(
    {
      type: "expense",
      category: "operating_expense",
      amount: 12,
      description: "Limpieza y papel higiénico para el local",
    },
    jorgeId
  );
  await db
    .update(cashMovements)
    .set({ createdAt: lima("2026-12-27T17:00:00") })
    .where(eq(cashMovements.id, yExp.id));

  const yOverview = await getCashOverview();
  const yExpected = yOverview.activeRegister?.expectedCash ?? 100;
  await closeCashRegister(
    {
      cashRegisterId: yesterdayReg.id,
      countedCash: yExpected,
      notes: "Cierre conforme del 27/12",
    },
    jorgeId
  );
  await db
    .update(cashRegisters)
    .set({ closedAt: lima("2026-12-27T20:30:00"), updatedAt: lima("2026-12-27T20:30:00") })
    .where(eq(cashRegisters.id, yesterdayReg.id));
  console.log(`✓ Jornada de ayer (27/12/2026) cerrada con cuadre exacto (${formatPEN(yExpected)}).`);

  // 5. JORNADA DE HOY (28/12/2026) — ABIERTA para seguir probando
  const todayReg = await openCashRegister(
    { openingAmount: 120, notes: "Sencillo inicial lunes 28/12 (monedas y billetes chicos)" },
    jorgeId
  );
  await db
    .update(cashRegisters)
    .set({ openedAt: lima("2026-12-28T08:00:00"), createdAt: lima("2026-12-28T08:00:00") })
    .where(eq(cashRegisters.id, todayReg.id));

  // Compra externa 09:00 a. m.
  const extPur = await createPurchase(
    {
      supplierName: "Distribuidora Mesa Redonda",
      documentNumber: "B001-04821",
      paidFromCashRegister: false,
      notes: "Reposición semanal de útiles escolares",
      items: [
        { productId: pid("stanford"), quantityUnits: 12, lineTotal: 66.0 },
        { productId: pid("faber_lap"), quantityUnits: 24, lineTotal: 14.4 },
      ],
    },
    jorgeId
  );
  await db
    .update(purchases)
    .set({ purchasedAt: lima("2026-12-28T09:00:00"), createdAt: lima("2026-12-28T09:00:00") })
    .where(eq(purchases.id, extPur.id));
  await db
    .update(stockMovements)
    .set({ createdAt: lima("2026-12-28T09:00:00") })
    .where(eq(stockMovements.referenceId, extPur.id));

  // Ingreso sencillo 10:15 a. m.
  const mIn = await addCashMovement(
    {
      type: "income",
      category: "opening_addition",
      amount: 40,
      description: "Reposición de sencillo en monedas de S/ 1 y S/ 0.50",
    },
    jorgeId
  );
  await db
    .update(cashMovements)
    .set({ createdAt: lima("2026-12-28T10:15:00") })
    .where(eq(cashMovements.id, mIn.id));

  // Egreso operativo 11:30 a. m.
  const mExp = await addCashMovement(
    {
      type: "expense",
      category: "operating_expense",
      amount: 15,
      description: "Compra de bolsas plásticas y pasaje",
    },
    luciaId
  );
  await db
    .update(cashMovements)
    .set({ createdAt: lima("2026-12-28T11:30:00") })
    .where(eq(cashMovements.id, mExp.id));

  // Ventas de la mañana (08:20 -> 12:55)
  const todaySalesPlan = [
    {
      at: "2026-12-28T08:20:00",
      userId: jorgeId,
      method: "cash" as const,
      cashReceived: 10,
      discount: 0,
      items: [
        { productId: pid("copia_bn"), quantity: 10 },
        { productId: pid("folder"), quantity: 2 },
      ],
    },
    {
      at: "2026-12-28T08:42:00",
      userId: jorgeId,
      method: "yape" as const,
      discount: 0,
      items: [
        { productId: pid("impresion_bn"), quantity: 12 },
        { productId: pid("copia_color"), quantity: 4 },
      ],
    },
    {
      at: "2026-12-28T09:18:00",
      userId: luciaId,
      method: "cash" as const,
      cashReceived: 20,
      discount: 0,
      items: [
        { productId: pid("stanford"), quantity: 1 },
        { productId: pid("pilot"), quantity: 1 },
      ],
    },
    {
      at: "2026-12-28T09:35:00",
      userId: luciaId,
      method: "cash" as const,
      cashReceived: 10,
      discount: 0,
      items: [
        { productId: pid("cocacola"), quantity: 1 },
        { productId: pid("lays"), quantity: 1 },
        { productId: pid("globopop"), quantity: 2 },
      ],
    },
    {
      at: "2026-12-28T09:58:00",
      userId: luciaId,
      method: "plin" as const,
      discount: 0,
      items: [
        { productId: pid("cartulina"), quantity: 4 },
        { productId: pid("papelote"), quantity: 3 },
        { productId: pid("silicona"), quantity: 1 },
      ],
    },
    {
      at: "2026-12-28T10:25:00",
      userId: camilaId,
      method: "yape" as const,
      discount: 0,
      items: [
        { productId: pid("incakola"), quantity: 2 },
        { productId: pid("oreo"), quantity: 2 },
      ],
    },
    {
      at: "2026-12-28T10:48:00",
      userId: camilaId,
      method: "cash" as const,
      cashReceived: 50,
      discount: 1.5,
      items: [
        { productId: pid("colores24"), quantity: 1 },
        { productId: pid("stanford"), quantity: 1 },
      ],
    },
    {
      at: "2026-12-28T11:12:00",
      userId: luciaId,
      method: "cash" as const,
      cashReceived: 5,
      discount: 0,
      items: [
        { productId: pid("copia_bn"), quantity: 20 },
      ],
    },
    {
      at: "2026-12-28T11:45:00",
      userId: camilaId,
      method: "mixed" as const,
      cashReceived: 20,
      discount: 0,
      payments: [
        { method: "cash" as const, amount: 12 },
        { method: "yape" as const, amount: 10 },
      ],
      items: [
        { productId: pid("carrito"), quantity: 1 },
      ],
    },
    {
      at: "2026-12-28T12:08:00",
      userId: jorgeId,
      method: "transfer" as const,
      discount: 0,
      items: [
        { productId: pid("anillado"), quantity: 3 },
        { productId: pid("plastificado"), quantity: 4 },
      ],
    },
    {
      at: "2026-12-28T12:25:00",
      userId: luciaId,
      method: "cash" as const,
      cashReceived: 20,
      discount: 0,
      items: [
        { productId: pid("sanluis"), quantity: 2 },
        { productId: pid("sublime"), quantity: 2 },
        { productId: pid("lays"), quantity: 1 },
      ],
    },
    // Venta que luego se anula
    {
      at: "2026-12-28T12:48:00",
      userId: camilaId,
      method: "cash" as const,
      cashReceived: 10,
      discount: 0,
      voidReason: "Cliente cambió de opinión antes de imprimir",
      items: [
        { productId: pid("impresion_bn"), quantity: 10 },
        { productId: pid("afiche"), quantity: 1 },
      ],
    },
    {
      at: "2026-12-28T13:35:00",
      userId: jorgeId,
      method: "card" as const,
      discount: 0,
      items: [
        { productId: pid("pelota"), quantity: 1 },
        { productId: pid("bolsa_regalo"), quantity: 1 },
      ],
    },
    {
      at: "2026-12-28T14:05:00",
      userId: luciaId,
      method: "yape" as const,
      discount: 0,
      items: [
        { productId: pid("cocacola"), quantity: 2 },
        { productId: pid("incakola"), quantity: 1 },
        { productId: pid("oreo"), quantity: 3 },
      ],
    },
    {
      at: "2026-12-28T14:22:00",
      userId: camilaId,
      method: "cash" as const,
      cashReceived: 20,
      discount: 0,
      items: [
        { productId: pid("pilot"), quantity: 2 },
        { productId: pid("faber_lap"), quantity: 3 },
      ],
    },
    {
      at: "2026-12-28T14:55:00",
      userId: luciaId,
      method: "mixed" as const,
      cashReceived: 10,
      discount: 0,
      payments: [
        { method: "cash" as const, amount: 5 },
        { method: "plin" as const, amount: 6 },
      ],
      items: [
        { productId: pid("afiche"), quantity: 2 },
        { productId: pid("cartulina"), quantity: 2 },
        { productId: pid("globopop"), quantity: 2 },
      ],
    },
    {
      at: "2026-12-28T15:18:00",
      userId: camilaId,
      method: "yape" as const,
      discount: 0,
      items: [
        { productId: pid("copia_color"), quantity: 10 },
        { productId: pid("copia_bn"), quantity: 25 },
      ],
    },
    {
      at: "2026-12-28T15:42:00",
      userId: jorgeId,
      method: "cash" as const,
      cashReceived: 20,
      discount: 0,
      items: [
        { productId: pid("cinta"), quantity: 1 },
        { productId: pid("sublime"), quantity: 2 },
        { productId: pid("sanluis"), quantity: 1 },
      ],
    },
  ];

  // Ejecutar primeros 12 turnos -> compra desde caja 13:10 -> resto
  for (let i = 0; i < todaySalesPlan.length; i += 1) {
    if (i === 12) {
      const cashPur = await createPurchase(
        {
          supplierName: "Distribuidora Bebidas Lima",
          documentNumber: "F002-11904",
          paidFromCashRegister: true,
          notes: "Pack gaseosas pagado directo de caja",
          items: [
            { productId: pid("cocacola"), quantityUnits: 12, lineTotal: 27.6 },
            { productId: pid("incakola"), quantityUnits: 12, lineTotal: 27.6 },
          ],
        },
        jorgeId
      );
      await db
        .update(purchases)
        .set({
          purchasedAt: lima("2026-12-28T13:10:00"),
          createdAt: lima("2026-12-28T13:10:00"),
        })
        .where(eq(purchases.id, cashPur.id));
      await db
        .update(stockMovements)
        .set({ createdAt: lima("2026-12-28T13:10:00") })
        .where(eq(stockMovements.referenceId, cashPur.id));
      await db
        .update(cashMovements)
        .set({ createdAt: lima("2026-12-28T13:10:00") })
        .where(eq(cashMovements.referenceId, cashPur.id));
    }

    if (i === 15) {
      const ownerDraw = await addCashMovement(
        {
          type: "expense",
          category: "owner_withdrawal",
          amount: 30,
          description: "Retiro para almuerzo del equipo",
        },
        jorgeId
      );
      await db
        .update(cashMovements)
        .set({ createdAt: lima("2026-12-28T14:30:00") })
        .where(eq(cashMovements.id, ownerDraw.id));
    }

    const plan = todaySalesPlan[i];
    const sale = await createSale(
      {
        items: plan.items,
        discount: plan.discount,
        paymentMethod: plan.method,
        payments: plan.payments,
        cashReceived: plan.cashReceived,
      },
      plan.userId
    );
    await setSaleTimestamp(sale.id, lima(plan.at));

    if (plan.voidReason) {
      await voidSale({ saleId: sale.id, reason: plan.voidReason }, jorgeId);
      await db
        .update(sales)
        .set({ voidedAt: lima("2026-12-28T12:52:00") })
        .where(eq(sales.id, sale.id));
      await db
        .update(stockMovements)
        .set({ createdAt: lima("2026-12-28T12:52:00") })
        .where(
          and(
            eq(stockMovements.referenceId, sale.id),
            eq(stockMovements.type, "sale_void")
          )
        );
    }
  }

  // Merma 03:20 p. m.
  const waste = await createStockAdjustment(
    {
      productId: pid("lays"),
      type: "waste",
      quantity: 2,
      reason: "Bolsas aplastadas al acomodar almacén",
    },
    jorgeId
  );
  await db
    .update(stockMovements)
    .set({ createdAt: lima("2026-12-28T15:20:00") })
    .where(
      and(
        eq(stockMovements.productId, waste.productId),
        eq(stockMovements.type, "waste")
      )
    );

  // Resumen final
  const finalCash = await getCashOverview();
  const active = finalCash.activeRegister!;
  console.log("\n✅ SIMULACIÓN COMPLETADA CON ÉXITO\n");
  console.log("───────────────────────────────────────────");
  console.log("Turno abierto HOY (28/12/2026):");
  console.log(`  • Sencillo inicial:      ${formatPEN(active.openingAmount)}`);
  console.log(`  • Ventas completadas:    ${active.payments.salesCount}`);
  console.log(`  • Ventas en efectivo:    ${formatPEN(active.payments.cash)}`);
  console.log(`  • Yape:                  ${formatPEN(active.payments.yape)}`);
  console.log(`  • Plin:                  ${formatPEN(active.payments.plin)}`);
  console.log(`  • Transferencia:         ${formatPEN(active.payments.transfer)}`);
  console.log(`  • Tarjeta:               ${formatPEN(active.payments.card)}`);
  console.log(`  • Total ventas hoy:      ${formatPEN(active.payments.totalSales)}`);
  console.log(`  • Ingresos extra caja:   +${formatPEN(active.manualIncomeTotal)}`);
  console.log(`  • Egresos de caja:       -${formatPEN(active.manualExpenseTotal)}`);
  console.log(`  • EFECTIVO ESPERADO:     ${formatPEN(active.expectedCash)}`);
  console.log("───────────────────────────────────────────");
  console.log("Cuentas creadas (contraseña: Jelam2026!):");
  console.log("  • tio.jorge      (Dueño / Admin)");
  console.log("  • hija.lucia     (Cajero / Apoyo)");
  console.log("  • sobrina.camila (Cajero / Apoyo)");
  console.log("───────────────────────────────────────────\n");

  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Error en simulación:", err);
  process.exit(1);
});
