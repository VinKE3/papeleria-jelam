# Estado del Proyecto: En Planificación

## 1. Objetivo General
Definir el propósito central del sistema.

## 2. Decisiones Técnicas Clave
- Web: Next.js 16 (App Router) + TypeScript estricto + Tailwind CSS v4 (`@tailwindcss/turbopack`) + shadcn/ui v4.
- Base de Datos & Storage: Supabase (PostgreSQL con Drizzle ORM `prepare: false` + Storage server-only).
- Seguridad: `src/proxy.ts` (Next.js 16), Web Crypto API sin `Buffer` con `exp`, `scrypt` + `timingSafeEqual`, Zod v4 `.strict()`, Zero Trust RBAC.
- Móvil (opcional `--with-mobile`): Expo Router aislado en `mobile/` (sin `npm workspaces`), `expo-secure-store`, `expo-notifications`, `expo-image`, `expo-updates`, EAS `.apk`.

## 3. Estado de Módulos
- [x] Scaffold base, Tailwind v4 Turbopack y tokens semánticos
- [x] Suite de componentes shadcn/ui v4 instalada
- [x] Motor de seguridad (`crypto.ts`, `password.ts`, `action-guard.ts`, `proxy.ts`)
- [x] Healthcheck `/api/health` y cliente Supabase server-only
- [ ] Configurar credenciales reales en `.env.local` (y `EXPO_PUBLIC_API_URL` en EAS si aplica)
- [ ] Definir esquemas de datos en `src/db/schema/`
- [ ] Implementar primer feature en `src/features/`

## 4. Bloqueos / Notas
- En Vercel (Serverless multi-instancia), migrar `rate-limit.ts` a `@upstash/ratelimit` antes de producción masiva.
- Si usas `eas update --channel preview`, recuerda configurar `--environment preview` y las variables `EXPO_PUBLIC_*` en EAS Project Environment Variables.
