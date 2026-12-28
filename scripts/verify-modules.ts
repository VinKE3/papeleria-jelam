import "./_load-env";

import assert from "node:assert/strict";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  cashMovements,
  cashRegisters,
  categories,
  products,
  purchaseItems,
  purchases,
  saleItems,
  salePayments,
  sales,
  stockMovements,
  users,
} from "@/db/schema";
import {
  authenticateByUsername,
  getActiveUserById,
} from "@/features/auth/services/auth.service";
import {
  createUser,
  listUsers,
  resetUserPassword,
  toggleUserActive,
  updateUserRole,
} from "@/features/users/services/users.service";
import {
  archiveProduct,
  createCategory,
  createProduct,
  listCategories,
  listProducts,
  toggleProductActive,
  toggleProductQuickAccess,
  updateProduct,
} from "@/features/products/services/products.service";
import {
  addCashMovement,
  closeCashRegister,
  deleteCashMovement,
  getCashOverview,
  openCashRegister,
} from "@/features/cash/services/cash.service";
import { createCashMovementSchema } from "@/features/cash/schemas/cash.schema";
import {
  createSale,
  getPosInitialData,
  voidSale,
} from "@/features/pos/services/pos.service";
import {
  createPurchase,
  createStockAdjustment,
  getPurchasesOverview,
} from "@/features/purchases/services/purchases.service";
import {
  getDashboardLiveData,
  getDashboardSummaryCounts,
} from "@/features/dashboard/services/dashboard.service";
import { getBusinessReport } from "@/features/reports/services/reports.service";
import { signPayload, verifySignedPayload } from "@/lib/security/crypto";
import { hashPassword, verifyPassword } from "@/lib/security/password";

let passed = 0;

function ok(label: string) {
  passed += 1;
  console.log(`  ✓ ${label}`);
}

async function expectReject(label: string, fn: () => Promise<unknown>, pattern?: RegExp) {
  let failed = false;
  try {
    await fn();
  } catch (err) {
    failed = true;
    if (pattern && err instanceof Error) {
      assert.match(err.message, pattern, `${label}: mensaje inesperado "${err.message}"`);
    }
  }
  assert.equal(failed, true, `${label}: debería haber lanzado un error`);
  ok(label);
}

async function main() {
  const runId = Date.now().toString(36);
  const createdUserIds: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdProductIds: string[] = [];
  const createdCashRegisterIds: string[] = [];
  const createdCashMovementIds: string[] = [];
  const createdSaleIds: string[] = [];
  const createdPurchaseIds: string[] = [];

  let exitCode = 0;

  try {
    console.log("\n=== BLOQUE 1: Criptografía, Auth y CRUD de Usuarios (Módulo 1) ===");

    // 1.1 Password hashing
    const hash = await hashPassword("ClaveSegura123!");
    assert.equal(await verifyPassword("ClaveSegura123!", hash), true);
    assert.equal(await verifyPassword("OtraClave!", hash), false);
    assert.equal(await verifyPassword("ClaveSegura123!", "corrupto"), false);
    ok("scrypt hashPassword / verifyPassword válidos e inválidos");

    // 1.2 Web Crypto HMAC + exp
    const validToken = await signPayload({ userId: "test-id", role: "admin" }, { expiresInSeconds: 60 });
    const verifiedValid = await verifySignedPayload(validToken);
    assert.equal(verifiedValid.valid, true);
    assert.equal(verifiedValid.data?.userId, "test-id");

    const tampered = `${validToken.slice(0, -1)}${validToken.endsWith("0") ? "1" : "0"}`;
    const verifiedTampered = await verifySignedPayload(tampered);
    assert.equal(verifiedTampered.valid, false);

    const expiredToken = await signPayload(
      { userId: "test-id", role: "user", exp: Math.floor(Date.now() / 1000) - 10 }
    );
    const verifiedExpired = await verifySignedPayload(expiredToken);
    assert.equal(verifiedExpired.valid, false);
    assert.equal(verifiedExpired.expired, true);
    ok("Web Crypto HMAC-SHA256 firma, manipulación y expiración (exp)");

    // 1.3 Auth con seed admin
    const adminAuth = await authenticateByUsername("ADMIN", "Jelam2026!");
    assert.ok(adminAuth, "admin seeded debe poder autenticarse (case-insensitive)");
    assert.equal(adminAuth.role, "super_admin");
    assert.equal(await authenticateByUsername("admin", "ClaveIncorrecta"), null);
    ok("authenticateByUsername (seed admin case-insensitive y rechazo clave incorrecta)");

    const superAdminCtx = { userId: adminAuth.id, role: "super_admin" as const };

    // 1.4 CRUD usuarios
    const cashierUsername = `qa_cajero_${runId}`;
    const ownerUsername = `qa_admin_${runId}`;

    const cashier = await createUser({
      fullName: "QA Cajera",
      username: cashierUsername,
      role: "user",
      password: "Password123!",
    });
    createdUserIds.push(cashier.id);
    ok("createUser cajera (role: user)");

    const qaAdmin = await createUser({
      fullName: "QA Admin",
      username: ownerUsername,
      role: "admin",
      password: "Password123!",
    });
    createdUserIds.push(qaAdmin.id);
    ok("createUser dueño secundario (role: admin)");

    await expectReject(
      "createUser rechaza username duplicado",
      () =>
        createUser({
          fullName: "Duplicado",
          username: cashierUsername,
          role: "user",
          password: "Password123!",
        }),
      /ya está registrado/i
    );

    const allUsers = await listUsers();
    assert.ok(allUsers.some((u) => u.id === cashier.id));
    assert.ok(allUsers.some((u) => u.id === qaAdmin.id));
    for (const u of allUsers) {
      assert.equal("passwordHash" in u, false, "listUsers nunca debe exponer passwordHash");
    }
    ok("listUsers devuelve usuarios sin passwordHash");

    // Cambio de clave
    await resetUserPassword(
      { targetUserId: cashier.id, newPassword: "NuevaClave456!" },
      superAdminCtx
    );
    assert.equal(await authenticateByUsername(cashierUsername, "Password123!"), null);
    assert.ok(await authenticateByUsername(cashierUsername, "NuevaClave456!"));
    ok("resetUserPassword invalida clave anterior y valida la nueva");

    // Desactivar y reactivar
    await toggleUserActive({ targetUserId: cashier.id, isActive: false }, superAdminCtx);
    assert.equal(await authenticateByUsername(cashierUsername, "NuevaClave456!"), null);
    assert.equal(await getActiveUserById(cashier.id), null);
    await toggleUserActive({ targetUserId: cashier.id, isActive: true }, superAdminCtx);
    assert.ok(await getActiveUserById(cashier.id));
    ok("toggleUserActive bloquea y restaura login/sesión activa");

    // Guardrails RBAC
    const qaAdminCtx = { userId: qaAdmin.id, role: "admin" as const };
    await expectReject(
      "toggleUserActive impide desactivarse a sí mismo",
      () => toggleUserActive({ targetUserId: qaAdmin.id, isActive: false }, qaAdminCtx),
      /propia cuenta/i
    );
    await expectReject(
      "admin secundario no puede desactivar a super_admin",
      () => toggleUserActive({ targetUserId: adminAuth.id, isActive: false }, qaAdminCtx),
      /Dueño Principal/i
    );
    await expectReject(
      "admin secundario no puede cambiar clave a super_admin",
      () =>
        resetUserPassword(
          { targetUserId: adminAuth.id, newPassword: "HackPassword!" },
          qaAdminCtx
        ),
      /Dueño Principal/i
    );
    await expectReject(
      "no se puede desactivar al único super_admin activo",
      () => toggleUserActive({ targetUserId: adminAuth.id, isActive: false }, superAdminCtx),
      /propia cuenta|único Dueño Principal/i
    );
    await expectReject(
      "no se puede degradar al único super_admin activo",
      () => updateUserRole({ targetUserId: adminAuth.id, role: "user" }, superAdminCtx),
      /único Dueño Principal/i
    );

    console.log("\n=== BLOQUE 2: Categorías, Productos, Servicios y Stock (Módulo 2) ===");

    // 2.1 Categorías
    const catName = `QA Útiles ${runId}`;
    const cat = await createCategory({
      name: catName,
      description: "Categoría temporal de QA",
    });
    createdCategoryIds.push(cat.id);
    assert.match(cat.slug, /^qa-utiles-/);
    ok("createCategory normaliza slug sin acentos");

    await expectReject(
      "createCategory rechaza duplicado por nombre/slug",
      () => createCategory({ name: `qa utiles ${runId}`, description: "" }),
      /Ya existe/i
    );

    const cats = await listCategories();
    assert.ok(cats.some((c) => c.id === cat.id));
    ok("listCategories incluye la nueva categoría");

    // 2.2 Producto físico con SKU automático y stock inicial
    const testBarcode = `775999${runId.slice(-6).padStart(6, "0")}`;
    const prod = await createProduct(
      {
        name: `QA Cuaderno ${runId}`,
        categoryId: cat.id,
        sku: "",
        barcode: testBarcode,
        type: "product",
        unitLabel: "unidad",
        costPrice: 1.5,
        salePrice: 2.5,
        stock: 20,
        minStock: 5,
        isQuickAccess: false,
      },
      adminAuth.id
    );
    createdProductIds.push(prod.id);
    assert.match(prod.sku, /^JEL-\d{4}$/);
    assert.equal(prod.costPrice, 1.5);
    assert.equal(prod.salePrice, 2.5);
    assert.equal(prod.stock, 20);
    ok(`createProduct físico genera SKU automático (${prod.sku}) y guarda precios/stock`);

    const initMovs = await db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.productId, prod.id));
    assert.equal(initMovs.length, 1);
    assert.equal(initMovs[0].type, "adjustment_in");
    assert.equal(initMovs[0].quantityDelta, 20);
    assert.equal(initMovs[0].stockAfter, 20);
    ok("createProduct registra stock inicial automático en stock_movements");

    // 2.3 Barcode duplicado rechazado
    await expectReject(
      "createProduct rechaza código de barras duplicado",
      () =>
        createProduct(
          {
            name: "Producto Duplicado",
            categoryId: cat.id,
            sku: "",
            barcode: testBarcode,
            type: "product",
            unitLabel: "unidad",
            costPrice: 1,
            salePrice: 2,
            stock: 1,
            minStock: 1,
            isQuickAccess: false,
          },
          adminAuth.id
        ),
      /ya está asignado/i
    );

    // 2.4 Múltiples productos con barcode vacío -> NULL sin conflicto UNIQUE
    const prodNoBarcodeA = await createProduct(
      {
        name: `QA Sin Barra A ${runId}`,
        categoryId: cat.id,
        sku: "",
        barcode: "",
        type: "product",
        unitLabel: "unidad",
        costPrice: 0.5,
        salePrice: 1,
        stock: 10,
        minStock: 2,
        isQuickAccess: false,
      },
      adminAuth.id
    );
    createdProductIds.push(prodNoBarcodeA.id);

    const svc = await createProduct(
      {
        name: `QA Servicio ${runId}`,
        categoryId: cat.id,
        sku: "",
        barcode: "",
        type: "service",
        unitLabel: "hoja",
        costPrice: 0.0325,
        salePrice: 0.25,
        stock: 99,
        minStock: 10,
        isQuickAccess: true,
      },
      adminAuth.id
    );
    createdProductIds.push(svc.id);
    assert.equal(prodNoBarcodeA.barcode, null);
    assert.equal(svc.barcode, null);
    assert.equal(svc.stock, 0);
    assert.equal(svc.minStock, 0);
    assert.equal(svc.costPrice, 0.0325);
    const svcMovs = await db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.productId, svc.id));
    assert.equal(svcMovs.length, 0);
    ok("Múltiples barcodes vacíos (NULL) y servicio normaliza stock=0 con 4 decimales de costo");

    // 2.5 RBAC en listProducts
    const ownerList = await listProducts(true);
    const cashierList = await listProducts(false);
    const ownerProd = ownerList.products.find((p) => p.id === prod.id);
    const cashierProd = cashierList.products.find((p) => p.id === prod.id);
    assert.equal(ownerProd?.costPrice, 1.5);
    assert.equal(typeof ownerList.summary.inventoryCostValue, "number");
    assert.ok(cashierProd);
    assert.equal("costPrice" in cashierProd, false, "Cajero NO debe recibir costPrice");
    assert.equal(cashierList.summary.inventoryCostValue, undefined);
    ok("RBAC Zero Trust: listProducts(false) omite costPrice e inventoryCostValue");

    // 2.6 Update + Kardex automático
    await updateProduct(
      {
        id: prod.id,
        name: `QA Cuaderno Editado ${runId}`,
        categoryId: cat.id,
        sku: prod.sku,
        barcode: testBarcode,
        type: "product",
        unitLabel: "unidad",
        costPrice: 1.6,
        salePrice: 2.8,
        stock: 15,
        minStock: 5,
        isQuickAccess: false,
        stockAdjustmentReason: "Merma QA",
      },
      adminAuth.id
    );
    await updateProduct(
      {
        id: prod.id,
        name: `QA Cuaderno Editado ${runId}`,
        categoryId: cat.id,
        sku: prod.sku,
        barcode: testBarcode,
        type: "product",
        unitLabel: "unidad",
        costPrice: 1.6,
        salePrice: 2.8,
        stock: 18,
        minStock: 5,
        isQuickAccess: false,
        stockAdjustmentReason: "Reposición QA",
      },
      adminAuth.id
    );
    const allMovs = await db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.productId, prod.id))
      .orderBy(desc(stockMovements.createdAt));
    assert.equal(allMovs.length, 3);
    assert.ok(
      allMovs.some(
        (m) =>
          m.type === "adjustment_out" &&
          m.quantityDelta === -5 &&
          m.stockAfter === 15 &&
          m.reason === "Merma QA"
      )
    );
    assert.ok(
      allMovs.some(
        (m) =>
          m.type === "adjustment_in" &&
          m.quantityDelta === 3 &&
          m.stockAfter === 18 &&
          m.reason === "Reposición QA"
      )
    );
    ok("updateProduct registra correctamente adjustment_out (-5) y adjustment_in (+3) en Kardex");

    // 2.7 Toggles y soft delete liberando barcode
    await toggleProductQuickAccess(prod.id, true);
    await toggleProductActive(prod.id, false);
    const afterToggle = (await listProducts(true)).products.find((p) => p.id === prod.id);
    assert.equal(afterToggle?.isQuickAccess, true);
    assert.equal(afterToggle?.isActive, false);
    ok("toggleProductQuickAccess y toggleProductActive persisten en Supabase");

    await archiveProduct(prod.id);
    const afterArchive = (await listProducts(true)).products.find((p) => p.id === prod.id);
    assert.equal(afterArchive, undefined, "Producto archivado no debe aparecer en listProducts");

    const reused = await createProduct(
      {
        name: `QA Reuso Barcode ${runId}`,
        categoryId: cat.id,
        sku: "",
        barcode: testBarcode,
        type: "product",
        unitLabel: "unidad",
        costPrice: 1,
        salePrice: 2,
        stock: 2,
        minStock: 1,
        isQuickAccess: false,
      },
      adminAuth.id
    );
    createdProductIds.push(reused.id);
    ok("archiveProduct oculta producto y libera el código de barras para reutilizarlo");

    console.log("\n=== BLOQUE 3: Caja Chica, Movimientos y Arqueo (Módulo 3) ===");

    const existingOpen = await db
      .select({ id: cashRegisters.id })
      .from(cashRegisters)
      .where(and(eq(cashRegisters.status, "open"), isNull(cashRegisters.deletedAt)))
      .limit(1);

    if (existingOpen.length > 0) {
      console.log(
        "  ⚠ Ya existe una caja chica abierta real del usuario; se omite prueba destructiva de apertura/cierre para no alterarla."
      );
    } else {
      // Validación Zod coherencia tipo/categoría
      const badSchema = createCashMovementSchema.safeParse({
        type: "income",
        category: "supplier_payment",
        amount: 20,
        description: "Incoherente",
      });
      assert.equal(badSchema.success, false);
      ok("createCashMovementSchema rechaza incoherencia type=income con supplier_payment");

      const reg = await openCashRegister(
        { openingAmount: 100, notes: "QA Apertura" },
        cashier.id
      );
      createdCashRegisterIds.push(reg.id);
      assert.equal(reg.openingAmount, 100);
      ok("openCashRegister abre turno con S/ 100.00");

      await expectReject(
        "openCashRegister impide abrir una segunda caja simultánea",
        () => openCashRegister({ openingAmount: 50, notes: "Duplicada" }, adminAuth.id),
        /Ya existe una caja/i
      );

      const movIn = await addCashMovement(
        {
          type: "income",
          category: "opening_addition",
          amount: 50,
          description: "QA sencillo extra",
        },
        adminAuth.id
      );
      createdCashMovementIds.push(movIn.id);

      const movOut = await addCashMovement(
        {
          type: "expense",
          category: "supplier_payment",
          amount: 35.5,
          description: "QA proveedor bebidas",
        },
        cashier.id
      );
      createdCashMovementIds.push(movOut.id);

      let overview = await getCashOverview();
      assert.ok(overview.activeRegister);
      assert.equal(overview.activeRegister.expectedCash, 114.5);
      ok("Cálculo de caja chica: 100 + 50 - 35.50 = S/ 114.50");

      await expectReject(
        "addCashMovement rechaza egreso mayor al efectivo disponible",
        () =>
          addCashMovement(
            {
              type: "expense",
              category: "operating_expense",
              amount: 200,
              description: "Exceso QA",
            },
            cashier.id
          ),
        /supera el efectivo disponible/i
      );

      const movErr = await addCashMovement(
        {
          type: "expense",
          category: "owner_withdrawal",
          amount: 10,
          description: "QA error a borrar",
        },
        adminAuth.id
      );
      createdCashMovementIds.push(movErr.id);

      overview = await getCashOverview();
      assert.equal(overview.activeRegister?.expectedCash, 104.5);

      await deleteCashMovement(movErr.id);
      overview = await getCashOverview();
      assert.equal(overview.activeRegister?.expectedCash, 114.5);
      ok("deleteCashMovement restaura exactamente expectedCash a S/ 114.50");

      const closed = await closeCashRegister(
        {
          cashRegisterId: reg.id,
          countedCash: 112.0,
          notes: "QA cierre con faltante",
        },
        adminAuth.id
      );
      assert.equal(closed.expectedCash, 114.5);
      assert.equal(closed.countedCash, 112.0);
      assert.equal(closed.difference, -2.5);
      ok("closeCashRegister recalcula y guarda arqueo exacto (diferencia -S/ 2.50)");

      await expectReject(
        "closeCashRegister impide cerrar dos veces la misma caja",
        () =>
          closeCashRegister(
            { cashRegisterId: reg.id, countedCash: 112, notes: "" },
            adminAuth.id
          ),
        /ya fue cerrada/i
      );

      await expectReject(
        "deleteCashMovement impide eliminar movimiento de caja cerrada",
        () => deleteCashMovement(movOut.id),
        /todavía abierta/i
      );

      const afterClose = await getCashOverview();
      assert.equal(afterClose.activeRegister, null);
      assert.ok(afterClose.history.some((h) => h.id === reg.id && h.difference === -2.5));
      ok("getCashOverview muestra caja cerrada y cierre en historial");

      console.log("\n=== BLOQUE 4: POS, Integración Caja Chica, Kardex y Anulación (Módulo 4) ===");

      // Sin caja abierta no se puede vender
      await expectReject(
        "createSale bloquea ventas si la Caja Chica está cerrada",
        () =>
          createSale(
            {
              items: [{ productId: svc.id, quantity: 2 }],
              discount: 0,
              paymentMethod: "cash",
              cashReceived: 1,
            },
            cashier.id
          ),
        /abrir la Caja Chica/i
      );

      const posReg = await openCashRegister(
        { openingAmount: 50, notes: "QA POS Shift" },
        cashier.id
      );
      createdCashRegisterIds.push(posReg.id);

      // Verificar RBAC en getPosInitialData (no expone costPrice)
      const posInit = await getPosInitialData();
      assert.ok(posInit.activeRegister);
      for (const p of posInit.products) {
        assert.equal("costPrice" in p, false, "POS nunca debe exponer costPrice");
      }
      ok("getPosInitialData omite costPrice para todos los usuarios");

      // Venta en efectivo de producto físico (reused: stock=2, cost=1, sale=2) + servicio (svc: cost=0.0325, sale=0.25)
      const cashSale = await createSale(
        {
          items: [
            { productId: reused.id, quantity: 1 },
            { productId: svc.id, quantity: 4 },
          ],
          discount: 0.5,
          paymentMethod: "cash",
          cashReceived: 10,
        },
        cashier.id
      );
      createdSaleIds.push(cashSale.id);
      assert.equal(cashSale.subtotal, 3);
      assert.equal(cashSale.discount, 0.5);
      assert.equal(cashSale.total, 2.5);
      assert.equal(cashSale.cashReceived, 10);
      assert.equal(cashSale.changeGiven, 7.5);
      ok("createSale efectivo con descuento y vuelto exacto (S/ 10.00 - S/ 2.50 = S/ 7.50)");

      // Verificar ganancia congelada en DB (total 2.50 - cost 1.00 - 4*0.0325 = 1.37)
      const [dbCashSale] = await db
        .select({ totalCost: sales.totalCost, totalProfit: sales.totalProfit })
        .from(sales)
        .where(eq(sales.id, cashSale.id));
      assert.equal(Number.parseFloat(dbCashSale.totalCost), 1.13);
      assert.equal(Number.parseFloat(dbCashSale.totalProfit), 1.37);
      ok("createSale congela totalCost (S/ 1.1300) y totalProfit (S/ 1.37) en PostgreSQL");

      // Sobreventa bloqueada (queda stock=1 de reused)
      await expectReject(
        "createSale bloquea sobreventa cuando no alcanza el stock",
        () =>
          createSale(
            {
              items: [{ productId: reused.id, quantity: 5 }],
              discount: 0,
              paymentMethod: "cash",
              cashReceived: 20,
            },
            cashier.id
          ),
        /Stock insuficiente/i
      );

      // Venta mixta (Efectivo + Yape) usando el último stock de reused (sale=2.00) + 2*svc (0.50) = 2.50
      const mixedSale = await createSale(
        {
          items: [
            { productId: reused.id, quantity: 1 },
            { productId: svc.id, quantity: 2 },
          ],
          discount: 0,
          paymentMethod: "mixed",
          payments: [
            { method: "cash", amount: 1.0 },
            { method: "yape", amount: 1.5 },
          ],
          cashReceived: 5.0,
        },
        cashier.id
      );
      createdSaleIds.push(mixedSale.id);
      assert.equal(mixedSale.changeGiven, 4.0);
      ok("createSale pago mixto (Efectivo S/ 1.00 + Yape S/ 1.50) con vuelto exacto");

      // Verificar integración en tiempo real con Caja Chica
      const cashWithSales = await getCashOverview();
      assert.equal(cashWithSales.activeRegister?.payments.cash, 3.5);
      assert.equal(cashWithSales.activeRegister?.payments.yape, 1.5);
      assert.equal(cashWithSales.activeRegister?.payments.digitalTotal, 1.5);
      assert.equal(cashWithSales.activeRegister?.expectedCash, 53.5);
      ok("Integración POS ↔ Caja Chica exacta: expectedCash S/ 53.50, digital Yape S/ 1.50");

      // Verificar stock en 0 tras ambas ventas
      const [depleted] = await db
        .select({ stock: products.stock })
        .from(products)
        .where(eq(products.id, reused.id));
      assert.equal(depleted.stock, 0);

      // Anular venta mixta y comprobar devolución de stock + ajuste de caja chica
      await voidSale(
        { saleId: mixedSale.id, reason: "QA anulación de prueba" },
        adminAuth.id
      );
      const [restored] = await db
        .select({ stock: products.stock })
        .from(products)
        .where(eq(products.id, reused.id));
      assert.equal(restored.stock, 1);

      const voidMovs = await db
        .select()
        .from(stockMovements)
        .where(
          and(
            eq(stockMovements.referenceId, mixedSale.id),
            eq(stockMovements.type, "sale_void")
          )
        );
      assert.equal(voidMovs.length, 1);
      assert.equal(voidMovs[0].quantityDelta, 1);

      const cashAfterVoid = await getCashOverview();
      assert.equal(cashAfterVoid.activeRegister?.payments.cash, 2.5);
      assert.equal(cashAfterVoid.activeRegister?.payments.yape, 0);
      assert.equal(cashAfterVoid.activeRegister?.expectedCash, 52.5);
      ok("voidSale devuelve stock, registra sale_void en Kardex y actualiza Caja Chica (S/ 52.50)");

      // Cerrar caja de prueba del POS
      const posClosed = await closeCashRegister(
        { cashRegisterId: posReg.id, countedCash: 52.5, notes: "QA POS cierre exacto" },
        adminAuth.id
      );
      assert.equal(posClosed.difference, 0);
      await expectReject(
        "voidSale impide anular ventas de una caja ya cerrada",
        () =>
          voidSale({ saleId: cashSale.id, reason: "Intento tardío" }, adminAuth.id),
        /caja ya cerrada/i
      );

      console.log("\n=== BLOQUE 5: Compras, Costo Promedio, Caja Chica y Mermas (Módulo 5) ===");

      // reused actualmente tiene stock=1, cost=1.0000
      const purExternal = await createPurchase(
        {
          supplierName: "QA Mayorista Externo",
          documentNumber: "B001-QA",
          paidFromCashRegister: false,
          notes: "Compra externa QA",
          items: [{ productId: reused.id, quantityUnits: 3, lineTotal: 6.0 }], // unitCost = 2.0000
        },
        adminAuth.id
      );
      createdPurchaseIds.push(purExternal.id);
      assert.equal(purExternal.totalAmount, 6.0);

      // Costo promedio ponderado: (1*1.00 + 6.00) / (1+3) = 7/4 = 1.7500
      const [afterPurExt] = await db
        .select({ stock: products.stock, costPrice: products.costPrice })
        .from(products)
        .where(eq(products.id, reused.id));
      assert.equal(afterPurExt.stock, 4);
      assert.equal(Number.parseFloat(afterPurExt.costPrice), 1.75);
      ok("createPurchase externa actualiza stock (1→4) y costo promedio ponderado (S/ 1.7500)");

      // Abrir caja para probar compra pagada desde Caja Chica
      const purReg = await openCashRegister(
        { openingAmount: 50, notes: "QA Pur Shift" },
        adminAuth.id
      );
      createdCashRegisterIds.push(purReg.id);

      await expectReject(
        "createPurchase desde caja bloquea si supera efectivo disponible",
        () =>
          createPurchase(
            {
              supplierName: "QA Exceso",
              documentNumber: "",
              paidFromCashRegister: true,
              notes: "",
              items: [{ productId: reused.id, quantityUnits: 10, lineTotal: 80.0 }],
            },
            adminAuth.id
          ),
        /supera el efectivo disponible/i
      );

      const purCash = await createPurchase(
        {
          supplierName: "QA Distribuidor Bebidas",
          documentNumber: "F001-99",
          paidFromCashRegister: true,
          notes: "",
          items: [{ productId: reused.id, quantityUnits: 4, lineTotal: 11.0 }], // unitCost = 2.75
        },
        adminAuth.id
      );
      createdPurchaseIds.push(purCash.id);

      // Verificar egreso automático en Caja Chica (50 - 11 = 39)
      const cashAfterPur = await getCashOverview();
      assert.equal(cashAfterPur.activeRegister?.manualExpenseTotal, 11);
      assert.equal(cashAfterPur.activeRegister?.expectedCash, 39);

      // Costo promedio ponderado: (4*1.75 + 11.00) / (4+4) = 18/8 = 2.2500
      const [afterPurCash] = await db
        .select({ stock: products.stock, costPrice: products.costPrice })
        .from(products)
        .where(eq(products.id, reused.id));
      assert.equal(afterPurCash.stock, 8);
      assert.equal(Number.parseFloat(afterPurCash.costPrice), 2.25);
      ok("createPurchase desde Caja Chica descuenta efectivo (S/ 39.00) y recalcula costo (S/ 2.2500)");

      // Merma (waste) y bloqueo por exceso
      await createStockAdjustment(
        {
          productId: reused.id,
          type: "waste",
          quantity: 2,
          reason: "QA producto dañado",
        },
        adminAuth.id
      );
      const [afterWaste] = await db
        .select({ stock: products.stock })
        .from(products)
        .where(eq(products.id, reused.id));
      assert.equal(afterWaste.stock, 6);

      await expectReject(
        "createStockAdjustment bloquea merma mayor al stock disponible",
        () =>
          createStockAdjustment(
            {
              productId: reused.id,
              type: "waste",
              quantity: 50,
              reason: "Exceso QA",
            },
            adminAuth.id
          ),
        /Stock insuficiente/i
      );

      const purOverview = await getPurchasesOverview();
      assert.ok(purOverview.purchases.some((p) => p.id === purCash.id));
      assert.ok(purOverview.kardex.some((k) => k.type === "waste" && k.quantityDelta === -2));
      ok("createStockAdjustment registra merma y aparece en getPurchasesOverview().kardex");

      // Cerrar caja de prueba de compras
      await closeCashRegister(
        { cashRegisterId: purReg.id, countedCash: 39, notes: "QA cierre compras" },
        adminAuth.id
      );

      console.log("\n=== BLOQUE 6: Reportes de Rentabilidad y Dashboard en Vivo (Módulo 6) ===");

      const report = await getBusinessReport("30d");
      assert.ok(report.kpis.totalRevenue >= 2.5, "totalRevenue debe incluir la venta QA");
      assert.ok(report.kpis.grossProfit >= 1.37, "grossProfit debe incluir la ganancia QA");
      assert.ok(
        report.kpis.wasteLossValue > 0,
        "wasteLossValue debe reflejar la merma QA"
      );
      assert.ok(
        report.paymentBreakdown.some((p) => p.method === "cash" && p.amount >= 2.5),
        "paymentBreakdown debe incluir cobro en efectivo"
      );
      assert.ok(
        report.topByProfit.some((p) => p.productId === svc.id || p.productId === reused.id),
        "topByProfit debe incluir los ítems vendidos"
      );
      assert.ok(
        report.categoryPerformance.some((c) => c.categoryName === catName),
        "categoryPerformance debe incluir la categoría QA"
      );
      assert.ok(
        report.stagnantProducts.some((p) => p.productId === prodNoBarcodeA.id),
        "stagnantProducts debe detectar el producto QA sin ventas"
      );
      ok("getBusinessReport('30d') calcula ingresos, ganancia, mermas, categorías y sin rotación");

      const liveCounts = await getDashboardSummaryCounts();
      const ownerLive = await getDashboardLiveData(true, liveCounts);
      const cashierLive = await getDashboardLiveData(false, liveCounts);
      assert.equal(ownerLive.monthlySeries.length, 6);
      assert.equal(ownerLive.weeklySeries.length, 7);
      assert.ok(ownerLive.topProducts.length > 0, "topProducts vivo debe traer productos");
      assert.ok(
        ownerLive.monthlySeries.every((pt) => typeof pt.profit === "number"),
        "Dueño debe recibir profit en series"
      );
      assert.ok(
        cashierLive.monthlySeries.every((pt) => !("profit" in pt)),
        "Cajero NO debe recibir profit en series"
      );
      assert.ok(
        cashierLive.weeklySeries.every((pt) => !("profit" in pt)),
        "Cajero NO debe recibir profit en series semanales"
      );
      ok("getDashboardLiveData conecta series/Top 5 reales y cumple RBAC estricto");
    }

    console.log(`\n✅ TODAS LAS PRUEBAS PASARON (${passed} verificaciones OK).\n`);
  } catch (err) {
    exitCode = 1;
    console.error("\n❌ FALLÓ UNA PRUEBA:", err);
  } finally {
    console.log("🧹 Limpiando datos temporales de QA en Supabase...");
    if (createdPurchaseIds.length > 0) {
      await db
        .delete(cashMovements)
        .where(inArray(cashMovements.referenceId, createdPurchaseIds));
      await db
        .delete(purchaseItems)
        .where(inArray(purchaseItems.purchaseId, createdPurchaseIds));
      await db.delete(purchases).where(inArray(purchases.id, createdPurchaseIds));
    }
    if (createdSaleIds.length > 0) {
      await db.delete(salePayments).where(inArray(salePayments.saleId, createdSaleIds));
      await db.delete(saleItems).where(inArray(saleItems.saleId, createdSaleIds));
      await db.delete(sales).where(inArray(sales.id, createdSaleIds));
    }
    if (createdCashMovementIds.length > 0) {
      await db
        .delete(cashMovements)
        .where(inArray(cashMovements.id, createdCashMovementIds));
    }
    if (createdCashRegisterIds.length > 0) {
      await db
        .delete(cashRegisters)
        .where(inArray(cashRegisters.id, createdCashRegisterIds));
    }
    if (createdProductIds.length > 0) {
      await db
        .delete(stockMovements)
        .where(inArray(stockMovements.productId, createdProductIds));
      await db.delete(products).where(inArray(products.id, createdProductIds));
    }
    if (createdCategoryIds.length > 0) {
      await db.delete(categories).where(inArray(categories.id, createdCategoryIds));
    }
    if (createdUserIds.length > 0) {
      await db.delete(users).where(inArray(users.id, createdUserIds));
    }
    console.log("✓ Limpieza completada.");
  }

  process.exit(exitCode);
}

main();
