# Estado del Proyecto: Papelería JELAM

## 1. Objetivo General
Sistema web moderno para **Papelería JELAM** (Perú, `S/ PEN`, `America/Lima`) para reemplazar el registro en papel con control de ventas al contado (Efectivo, Yape, Plin, Transferencia, Tarjeta y pago mixto), caja chica diaria con arqueo, stock real compatible con lector de código de barras, compras a proveedores y métricas de ganancias.

## 2. Decisiones Técnicas Clave
- Web: Next.js 16.5.3 (App Router, `src/proxy.ts`, Turbopack) + TypeScript estricto + Tailwind CSS v4 (`@tailwindcss/turbopack`) + shadcn/ui v4 (`@base-ui/react`) + Recharts 3.
- Estética: Estilo Linear/Vercel con neutros zinc/slate, bordes de 1px, acento único índigo (`--primary`), modo claro/oscuro (`next-themes`) y tipografía Geist con `tabular-nums`.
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
  - [x] Gestión de Equipo y Roles (`/dashboard/usuarios`) para dueños
- [x] **Rediseño Admin Dashboard (Estilo Linear / Vercel)**
  - [x] Tema claro/oscuro (`next-themes`) + acento único índigo + Geist con `tabular-nums`
  - [x] Sidebar colapsable por secciones (*Operación*, *Inventario*, *Gestión*) + `Sheet` móvil
  - [x] Header con breadcrumbs dinámicos, búsqueda rápida (`Ctrl+K`), tema y campana de alertas reales
  - [x] 4 KPIs con insignias de tendencia, toggle *Vista demo* / *Datos reales* (RBAC estricto)
  - [x] Grid 2/3 + 1/3: gráfico de área suavizado (`Recharts`, 7 días / 6 meses) + panel de actividad y top 5
  - [x] Tabla interactiva de ventas recientes con buscador, filtros por estado/pago, paginación y vista previa de ticket térmico 58mm imprimible
  - [x] Skeletons (`loading.tsx`) en `/dashboard` y `/dashboard/usuarios`
- [x] **Módulo 2 — Catálogo de Productos, Servicios y Escáner**
  - [x] CRUD completo en `/dashboard/productos` (productos físicos vs. servicios)
  - [x] Generación automática de SKU (`JEL-0001`), validación única de código de barras (`null` cuando está vacío) y soft-delete liberando el código
  - [x] Modo **Alta rápida con escáner** (mantiene categoría y unidad entre cargas y devuelve foco al lector)
  - [x] Gestión de categorías con conteo de productos
  - [x] Margen en vivo (`S/` y `%`), registro automático en `stock_movements`, RBAC estricto (`costPrice` omitido para cajeros)
  - [x] Activado en `AppShell`, `Ctrl+K` y skeleton `loading.tsx`
- [x] **Módulo 3 — Caja Chica (Apertura, Movimientos y Arqueo)**
  - [x] Apertura de turno diario con sencillo inicial y botones rápidos (`S/ 50`, `S/ 100`, `S/ 150`, `S/ 200`)
  - [x] Ingresos y egresos manuales categorizados con validación de efectivo disponible en servidor
  - [x] Eliminación de movimientos manuales erróneos (solo dueños) antes del cierre
  - [x] Cierre con arqueo, recálculo Zero Trust y calculadora de billetes/monedas del Perú (`S/ 200` a `S/ 0.10`)
  - [x] Desglose de cobros por medio de pago e historial de cierres diarios en `/dashboard/caja`
  - [x] Activado en `AppShell`, `Ctrl+K`, alertas de campana y skeleton `loading.tsx`
- [x] **Módulo 4 — Punto de Venta (POS) + Ticket Opcional**
  - [x] Escaneo directo de código de barras (`F2` para enfocar) + botones de acceso rápido 1 clic
  - [x] Carrito con control de stock, descuento opcional y vuelto automático
  - [x] Cobro simple (**Efectivo, Yape, Plin, Transferencia, Tarjeta**) y **Pago Mixto**
  - [x] Descuento atómico de stock + registro automático en `stock_movements` y costo/ganancia congelados en `sale_items`
  - [x] Integración directa en tiempo real con **Caja Chica** (`payments` + `expectedCash`)
  - [x] Vista previa e impresión opcional de **ticket térmico 58mm** y anulación exclusiva de dueños (`sale_void`)
  - [x] Activado en `AppShell`, `Ctrl+K` y skeleton `loading.tsx`
- [x] **Módulo 5 — Compras, Reposición y Kardex**
  - [x] Exclusivo de dueños (`admin` / `super_admin`) en `/dashboard/compras`
  - [x] Registro de compras con conversor de cajas/paquetes a unidades y costo unitario resultante en vivo
  - [x] Actualización automática de stock y **costo promedio ponderado**
  - [x] Opción de pago desde **Caja Chica** creando egreso `supplier_payment` automático con validación de saldo
  - [x] Lista de reposición (`stock <= minStock`) con botón **Reponer** en 1 clic
  - [x] Registro de mermas/ajustes (`waste`, `adjustment_out`, `adjustment_in`) y Kardex filtrable
  - [x] Activado en `AppShell`, `Ctrl+K` y skeleton `loading.tsx`
- [x] **Módulo 6 — Reportes de Rentabilidad y Dashboard 100% Vivo**
  - [x] `/dashboard/reportes` exclusivo de dueños (`admin` / `super_admin`) con filtros (`7d`, `30d`, `month`, `90d`, `all`)
  - [x] Ganancia bruta/neta real, egresos operativos, mermas estimadas e inversión en compras
  - [x] Gráfico interactivo Área/Barras (`Recharts`), cobros por medio de pago y tabla de rentabilidad por categoría
  - [x] Rankings Top 10 (*Más rentables*, *Más vendidos*) y detector de **productos sin rotación** (capital parado)
  - [x] Exportación CSV compatible con Excel (BOM UTF-8)
  - [x] `getDashboardLiveData` conectado 100% a series reales (`America/Lima`) y Top 5 en vivo con RBAC estricto
  - [x] Activado en `AppShell`, `Ctrl+K` y skeleton `loading.tsx`
- [x] **Paginación unificada (`10 / 15 / 25 / 50`)**
  - [x] Hook `src/hooks/use-pagination.ts` y componente `src/components/shared/table-pagination.tsx`
  - [x] Conectado en las 11 tablas del sistema (Dashboard, Productos, Caja Chica ×2, POS, Compras ×3, Reportes ×3, Equipo y Roles)
  - [x] Límites de lectura ampliados en servicios (`200–300` registros) para paginar historial real sin cortes prematuros
- [x] **Centro de Notificaciones Operativo (`NotificationsMenu`)**
  - [x] Servicio real `getBusinessNotifications(isOwner)` con RBAC: caja cerrada/turno largo, agotados, stock bajo, anulaciones hoy, mermas recientes y diferencia en último cierre
  - [x] Contador numérico de no leídas, huellas dinámicas (`localStorage` vía `useSyncExternalStore`), marcado individual/masivo y botón Actualizar
  - [x] Deep-linking directo a `/dashboard/compras?tab=restock|kardex` y `/dashboard/productos?stock=low|out`

## 4. Bloqueos / Notas
- Cambiar la contraseña inicial de `admin` (`Jelam2026!`) desde `/dashboard/usuarios` después del primer ingreso.
- En Vercel (Serverless multi-instancia), migrar `rate-limit.ts` a `@upstash/ratelimit` antes de producción masiva.
