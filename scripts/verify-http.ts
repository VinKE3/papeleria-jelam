import "./_load-env";

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { authenticateByUsername } from "@/features/auth/services/auth.service";
import { createUser } from "@/features/users/services/users.service";
import { signPayload } from "@/lib/security/crypto";

const PORT = 3099;
const BASE_URL = `http://127.0.0.1:${PORT}`;
let passed = 0;

function ok(label: string) {
  passed += 1;
  console.log(`  ✓ ${label}`);
}

async function waitForServer(timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // esperando inicio
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`El servidor Next.js no respondió en ${BASE_URL} tras ${timeoutMs}ms`);
}

async function main() {
  const runId = Date.now().toString(36);
  let tempCashierId: string | null = null;
  let exitCode = 0;

  // Ejecutar next start con el binario local en node_modules
  const nextBin = require.resolve("next/dist/bin/next");
  const server = spawn(process.execPath, [nextBin, "start", "-p", String(PORT)], {
    stdio: "pipe",
    env: { ...process.env },
  });

  try {
    console.log(`\n🚀 Levantando Next.js en ${BASE_URL} para pruebas HTTP E2E...`);
    await waitForServer();
    ok("Servidor Next.js levantado y /api/health responde 200");

    // 1. Healthcheck
    const healthRes = await fetch(`${BASE_URL}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { status?: string };
    assert.equal(healthJson.status, "ok");
    ok("GET /api/health → 200 { status: 'ok' }");

    // 2. Sin sesión
    const rootRes = await fetch(`${BASE_URL}/`, { redirect: "manual" });
    assert.equal(rootRes.status, 307);
    assert.match(rootRes.headers.get("location") ?? "", /\/login$/);
    ok("Sin sesión: GET / redirige 307 a /login");

    for (const path of [
      "/dashboard",
      "/dashboard/pos",
      "/dashboard/productos",
      "/dashboard/caja",
      "/dashboard/compras",
      "/dashboard/reportes",
      "/dashboard/usuarios",
    ]) {
      const res = await fetch(`${BASE_URL}${path}`, { redirect: "manual" });
      assert.equal(res.status, 307, `${path} debe redirigir sin sesión`);
      assert.match(
        res.headers.get("location") ?? "",
        new RegExp(`/login\\?redirect=${encodeURIComponent(path).replace(/%/g, "%")}|/login\\?redirect=${path.replace(/\//g, "%2F")}|/login`),
        `${path} debe redirigir a /login`
      );
    }
    ok("Sin sesión: /dashboard, /productos, /caja y /usuarios redirigen a /login");

    const apiNoAuth = await fetch(`${BASE_URL}/api/admin/ping`, { redirect: "manual" });
    assert.equal(apiNoAuth.status, 401);
    ok("Sin sesión: /api/admin/ping responde 401 JSON");

    // 3. Cookie alterada
    const badCookieRes = await fetch(`${BASE_URL}/dashboard`, {
      redirect: "manual",
      headers: { Cookie: "session_token=abc.deadbeef" },
    });
    assert.equal(badCookieRes.status, 307);
    assert.match(badCookieRes.headers.get("location") ?? "", /\/login/);
    ok("Cookie alterada: redirige a /login y rechaza acceso");

    // 4. Sesión de Cajero (user)
    const cashier = await createUser({
      fullName: "QA HTTP Cajera",
      username: `qa_http_caj_${runId}`,
      role: "user",
      password: "Password123!",
    });
    tempCashierId = cashier.id;
    const cashierToken = await signPayload({
      userId: cashier.id,
      role: "user",
      fullName: cashier.fullName,
    });
    const cashierHeaders = { Cookie: `session_token=${cashierToken}` };

    const cashierDash = await fetch(`${BASE_URL}/dashboard`, {
      headers: cashierHeaders,
    });
    assert.equal(cashierDash.status, 200);
    const cashierDashHtml = await cashierDash.text();
    assert.equal(
      cashierDashHtml.includes("Ganancia neta estimada"),
      false,
      "Cajero NO debe ver 'Ganancia neta estimada' en /dashboard"
    );
    ok("Cajero: /dashboard carga 200 y oculta 'Ganancia neta estimada'");

    const cashierProd = await fetch(`${BASE_URL}/dashboard/productos`, {
      headers: cashierHeaders,
    });
    assert.equal(cashierProd.status, 200);
    const cashierProdHtml = await cashierProd.text();
    assert.equal(
      cashierProdHtml.includes("Alta rápida (Escáner)"),
      false,
      "Cajero NO debe ver botón 'Alta rápida (Escáner)'"
    );
    assert.equal(
      cashierProdHtml.includes("Nuevo producto"),
      false,
      "Cajero NO debe ver botón 'Nuevo producto'"
    );
    ok("Cajero: /dashboard/productos carga 200 y oculta controles de dueño");

    const cashierCash = await fetch(`${BASE_URL}/dashboard/caja`, {
      headers: cashierHeaders,
    });
    assert.equal(cashierCash.status, 200);
    ok("Cajero: /dashboard/caja carga 200");

    const cashierPos = await fetch(`${BASE_URL}/dashboard/pos`, {
      headers: cashierHeaders,
    });
    assert.equal(cashierPos.status, 200);
    ok("Cajero: /dashboard/pos carga 200");

    const cashierUsers = await fetch(`${BASE_URL}/dashboard/usuarios`, {
      redirect: "manual",
      headers: cashierHeaders,
    });
    assert.equal(cashierUsers.status, 307);
    assert.match(cashierUsers.headers.get("location") ?? "", /\/dashboard$/);
    ok("Cajero: /dashboard/usuarios bloqueado por RBAC (307 → /dashboard)");

    const cashierPurchases = await fetch(`${BASE_URL}/dashboard/compras`, {
      redirect: "manual",
      headers: cashierHeaders,
    });
    assert.equal(cashierPurchases.status, 307);
    assert.match(cashierPurchases.headers.get("location") ?? "", /\/dashboard$/);
    ok("Cajero: /dashboard/compras bloqueado por RBAC (307 → /dashboard)");

    const cashierReports = await fetch(`${BASE_URL}/dashboard/reportes`, {
      redirect: "manual",
      headers: cashierHeaders,
    });
    assert.equal(cashierReports.status, 307);
    assert.match(cashierReports.headers.get("location") ?? "", /\/dashboard$/);
    ok("Cajero: /dashboard/reportes bloqueado por RBAC (307 → /dashboard)");

    // 5. Sesión de Dueño (super_admin)
    const adminUser = await authenticateByUsername("admin", "Jelam2026!");
    assert.ok(adminUser, "admin debe existir");
    const adminToken = await signPayload({
      userId: adminUser.id,
      role: adminUser.role,
      fullName: adminUser.fullName,
    });
    const adminHeaders = { Cookie: `session_token=${adminToken}` };

    const adminLoginRes = await fetch(`${BASE_URL}/login`, {
      redirect: "manual",
      headers: adminHeaders,
    });
    assert.equal(adminLoginRes.status, 307);
    assert.match(adminLoginRes.headers.get("location") ?? "", /\/dashboard$/);
    ok("Dueño autenticado: /login redirige 307 a /dashboard");

    const adminDash = await fetch(`${BASE_URL}/dashboard`, { headers: adminHeaders });
    assert.equal(adminDash.status, 200);
    const adminDashHtml = await adminDash.text();
    assert.equal(adminDashHtml.includes("Ganancia neta estimada"), true);
    ok("Dueño: /dashboard carga 200 y muestra 'Ganancia neta estimada'");

    const adminUsers = await fetch(`${BASE_URL}/dashboard/usuarios`, {
      headers: adminHeaders,
    });
    assert.equal(adminUsers.status, 200);
    ok("Dueño: /dashboard/usuarios carga 200");

    const adminProd = await fetch(`${BASE_URL}/dashboard/productos`, {
      headers: adminHeaders,
    });
    assert.equal(adminProd.status, 200);
    const adminProdHtml = await adminProd.text();
    assert.equal(adminProdHtml.includes("Nuevo producto"), true);
    assert.equal(adminProdHtml.includes("Alta rápida (Escáner)"), true);
    ok("Dueño: /dashboard/productos carga 200 con botones de gestión y escáner");

    const adminCash = await fetch(`${BASE_URL}/dashboard/caja`, { headers: adminHeaders });
    assert.equal(adminCash.status, 200);
    ok("Dueño: /dashboard/caja carga 200");

    const adminPos = await fetch(`${BASE_URL}/dashboard/pos`, { headers: adminHeaders });
    assert.equal(adminPos.status, 200);
    ok("Dueño: /dashboard/pos carga 200");

    const adminPurchases = await fetch(`${BASE_URL}/dashboard/compras`, {
      headers: adminHeaders,
    });
    assert.equal(adminPurchases.status, 200);
    ok("Dueño: /dashboard/compras carga 200");

    const adminReports = await fetch(`${BASE_URL}/dashboard/reportes`, {
      headers: adminHeaders,
    });
    assert.equal(adminReports.status, 200);
    ok("Dueño: /dashboard/reportes carga 200");

    console.log(`\n✅ TODAS LAS PRUEBAS HTTP E2E PASARON (${passed} verificaciones OK).\n`);
  } catch (err) {
    exitCode = 1;
    console.error("\n❌ FALLÓ UNA PRUEBA HTTP:", err);
  } finally {
    server.kill("SIGTERM");
    if (tempCashierId) {
      await db.delete(users).where(eq(users.id, tempCashierId));
      console.log("🧹 Usuario temporal QA HTTP eliminado.");
    }
  }

  process.exit(exitCode);
}

main();
