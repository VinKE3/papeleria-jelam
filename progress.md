# Estado del Proyecto: Papelería JELAM

## 1. Objetivo General
Sistema web moderno para **Papelería JELAM** (Perú, `S/ PEN`, `America/Lima`) para reemplazar el registro en papel con control de ventas al contado (Efectivo, Yape, Plin, Transferencia, Tarjeta y pago mixto), caja chica diaria con arqueo, stock real compatible con lector de código de barras, compras a proveedores y métricas de ganancias.

## 2. Decisiones Técnicas Clave
- Web: Next.js 16.5.3 (App Router, `src/proxy.ts`, Turbopack) + TypeScript estricto + Tailwind CSS v4 (`@tailwindcss/turbopack`) + shadcn/ui v4 (`@base-ui/react`).
- Base de Datos & Storage: Supabase (PostgreSQL Transaction Pooler con Drizzle ORM `prepare: false` + Storage server-only en bucket privado `uploads`).
- Seguridad: `src/proxy.ts`, Web Crypto API HMAC-SHA256 sin `Buffer` con `exp`, `scrypt` + `timingSafeEqual`, Zod v4 `.strict()`, Zero Trust RBAC (`super_admin` / `admin` dueños vs. `user` cajeros).
- Moneda y Zona Horaria: `PEN (S/)` y `America/Lima`.

## 3. Estado de Módulos
- [x] Scaffold base, Tailwind v4 Turbopack y tokens semánticos
- [x] Suite de componentes shadcn/ui v4 instalada
- [x] Motor de seguridad (`crypto.ts`, `password.ts`, `action-guard.ts`, `proxy.ts`)
- [x] Conexión Supabase configurada en `.env.local` (no trackeado en Git)
- [x] **Módulo 1 — Base de Datos, Login y Estructura Base**
  - [x] Esquema completo en `src/db/schema/` (11 tablas + 8 enums + relaciones) empujado a Supabase
  - [x] Seed idempotente (`src/db/seed.ts`): usuario `admin`, 7 categorías y 3 servicios de acceso rápido
  - [x] Login seguro (`/login`), logout y redirección raíz (`/`)
  - [x] Layout `AppShell` con navegación filtrada por rol y `Sheet` móvil
  - [x] Panel inicial (`/dashboard`) con conteos reales de Supabase
  - [x] Gestión de Equipo y Roles (`/dashboard/usuarios`) para dueños
- [ ] **Módulo 2 — Catálogo de Productos, Servicios y Escáner**
- [ ] **Módulo 3 — Caja Chica (Apertura, Movimientos y Arqueo)**
- [ ] **Módulo 4 — Punto de Venta (POS) + Ticket Opcional**
- [ ] **Módulo 5 — Compras, Reposición y Kardex**
- [ ] **Módulo 6 — Dashboard y Métricas de Rentabilidad**

## 4. Bloqueos / Notas
- Cambiar la contraseña inicial de `admin` (`Jelam2026!`) desde `/dashboard/usuarios` después del primer ingreso.
- En Vercel (Serverless multi-instancia), migrar `rate-limit.ts` a `@upstash/ratelimit` antes de producción masiva.
