import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySignedPayload, type SessionPayload } from "@/lib/security/crypto";

const AUTH_PAGES = ["/login", "/register", "/forgot-password"];
const PUBLIC_API_ROUTES = ["/api/public", "/api/health"];
const MOBILE_API_PREFIX = "/api/mobile";
const OWNER_ONLY_PAGES = [
  "/dashboard/usuarios",
  "/dashboard/compras",
  "/dashboard/reportes",
  "/dashboard/admins",
];

function isAdmin(role?: SessionPayload["role"]): boolean {
  return role === "admin" || role === "super_admin";
}

function isValidRole(role?: SessionPayload["role"]): boolean {
  return role === "super_admin" || role === "admin" || role === "user";
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.match(/\.(png|jpg|jpeg|svg|webp|ico)$/)
  ) {
    return NextResponse.next();
  }

  const isPublicApi = PUBLIC_API_ROUTES.some((route) => pathname.startsWith(route));
  const isMobileApi = pathname.startsWith(MOBILE_API_PREFIX);
  const isAuthPage = AUTH_PAGES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  const isApiRoute = pathname.startsWith("/api/");
  const isOwnerOnlyPage = OWNER_ONLY_PAGES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  // 1. APIs públicas y móviles no usan cookie de sesión web
  if (isPublicApi || isMobileApi) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get("session_token")?.value;
  const session = sessionCookie
    ? await verifySignedPayload<SessionPayload>(sessionCookie)
    : { valid: false, data: undefined };

  const hasValidSession = Boolean(
    session.valid && session.data?.userId && isValidRole(session.data?.role)
  );
  const hasAdminSession = hasValidSession && isAdmin(session.data?.role);

  // 2. Redirigir raíz según estado de sesión
  if (pathname === "/") {
    return NextResponse.redirect(new URL(hasValidSession ? "/dashboard" : "/login", request.url));
  }

  // 3. Bloquear acceso sin sesión válida a rutas privadas (JSON 401 para APIs, redirect para páginas)
  if (!hasValidSession && !isAuthPage) {
    if (isApiRoute) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    if (pathname.startsWith("/dashboard")) {
      loginUrl.searchParams.set("redirect", pathname);
    }
    const response = NextResponse.redirect(loginUrl);
    if (sessionCookie) response.cookies.delete("session_token");
    return response;
  }

  // 4. Redirigir usuarios autenticados fuera de /login
  if (hasValidSession && isAuthPage) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // 5. Restringir rutas exclusivas de dueños (admin / super_admin)
  if (isOwnerOnlyPage && !hasAdminSession) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // 6. Proteger /api/admin
  if (pathname.startsWith("/api/admin") && !hasAdminSession) {
    return NextResponse.json({ error: "Acceso denegado: permisos insuficientes" }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
