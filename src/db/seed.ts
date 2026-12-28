import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { hashPassword } from "../lib/security/password";

const SEED_CATEGORIES = [
  { name: "Copias e Impresiones", slug: "copias-impresiones", description: "Fotocopias, impresiones y escaneos", sortOrder: 1 },
  { name: "Útiles Escolares", slug: "utiles-escolares", description: "Cuadernos, lapiceros, lápices, colores y más", sortOrder: 2 },
  { name: "Juguetes", slug: "juguetes", description: "Juguetes y novedades para niños", sortOrder: 3 },
  { name: "Afiches y Láminas", slug: "afiches-laminas", description: "Afiches, cartulinas, papelotes y láminas", sortOrder: 4 },
  { name: "Golosinas", slug: "golosinas", description: "Dulces, galletas, chocolates y snacks", sortOrder: 5 },
  { name: "Bebidas", slug: "bebidas", description: "Aguas, gaseosas, jugos y refrescos", sortOrder: 6 },
  { name: "Bazar y Varios", slug: "bazar-varios", description: "Artículos varios y regalos", sortOrder: 7 },
];

const SEED_SERVICES = [
  {
    name: "Copia B/N A4",
    sku: "JEL-SRV-01",
    unitLabel: "hoja",
    costPrice: "0.0500",
    salePrice: "0.20",
  },
  {
    name: "Copia Color A4",
    sku: "JEL-SRV-02",
    unitLabel: "hoja",
    costPrice: "0.1500",
    salePrice: "0.50",
  },
  {
    name: "Impresión B/N A4",
    sku: "JEL-SRV-03",
    unitLabel: "hoja",
    costPrice: "0.0600",
    salePrice: "0.30",
  },
];

async function runSeed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL no está configurada en .env.local");
  }

  const client = postgres(databaseUrl, { prepare: false, max: 1 });
  const db = drizzle(client, { schema });

  try {
    console.log("🌱 Iniciando seed de Papelería JELAM...");

    const adminPasswordHash = await hashPassword("Jelam2026!");
    await db
      .insert(schema.users)
      .values({
        fullName: "Dueño JELAM",
        username: "admin",
        passwordHash: adminPasswordHash,
        role: "super_admin",
        isActive: true,
      })
      .onConflictDoNothing({ target: schema.users.username });

    console.log("✓ Usuario inicial 'admin' verificado.");

    await db
      .insert(schema.categories)
      .values(SEED_CATEGORIES)
      .onConflictDoNothing({ target: schema.categories.slug });

    const [copiasCategory] = await db
      .select({ id: schema.categories.id })
      .from(schema.categories)
      .where(eq(schema.categories.slug, "copias-impresiones"))
      .limit(1);

    console.log("✓ Categorías base verificadas.");

    if (copiasCategory) {
      await db
        .insert(schema.products)
        .values(
          SEED_SERVICES.map((svc) => ({
            ...svc,
            categoryId: copiasCategory.id,
            type: "service" as const,
            stock: 0,
            minStock: 0,
            isQuickAccess: true,
            isActive: true,
          }))
        )
        .onConflictDoNothing({ target: schema.products.sku });

      console.log("✓ Servicios de acceso rápido verificados.");
    }

    console.log("✅ Seed completado correctamente.");
  } finally {
    await client.end();
  }
}

runSeed().catch((err) => {
  console.error("❌ Error ejecutando seed:", err);
  process.exit(1);
});
