import Link from "next/link";
import { and, count, eq, isNull } from "drizzle-orm";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Circle,
  Clock,
  FolderKanban,
  Package,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { db } from "@/db";
import { categories, products, users } from "@/db/schema";
import { ROLE_LABELS, formatLimaDateTime } from "@/lib/format";
import { getSession, isAdminRole } from "@/lib/security/action-guard";

const ROADMAP_MODULES = [
  {
    step: 1,
    title: "Base de Datos, Acceso y Equipo",
    description: "Esquema PostgreSQL, login seguro con roles y gestión de usuarios.",
    status: "done" as const,
    icon: Users,
  },
  {
    step: 2,
    title: "Catálogo de Productos y Servicios",
    description: "Código de barras, alta rápida con escáner, precios y stock mínimo.",
    status: "next" as const,
    icon: Package,
  },
  {
    step: 3,
    title: "Caja Chica y Arqueo Diario",
    description: "Apertura de sencillo, egresos rápidos y cierre con diferencia.",
    status: "pending" as const,
    icon: Wallet,
  },
  {
    step: 4,
    title: "Punto de Venta (POS) + Ticket",
    description: "Escaneo directo, botones rápidos, Yape/Plin/Efectivo y vuelto.",
    status: "pending" as const,
    icon: ShoppingCart,
  },
  {
    step: 5,
    title: "Compras, Reposición y Kardex",
    description: "Ingreso de mercadería, costo unitario y alertas de stock bajo.",
    status: "pending" as const,
    icon: Truck,
  },
  {
    step: 6,
    title: "Dashboard de Ganancias y Métricas",
    description: "Margen real, más vendidos, ventas por categoría y horas pico.",
    status: "pending" as const,
    icon: BarChart3,
  },
];

export default async function DashboardPage() {
  const session = await getSession();
  const isOwner = isAdminRole(session?.role);

  const [[usersCount], [categoriesCount], [productsCount]] = await Promise.all([
    db
      .select({ value: count() })
      .from(users)
      .where(and(eq(users.isActive, true), isNull(users.deletedAt))),
    db
      .select({ value: count() })
      .from(categories)
      .where(and(eq(categories.isActive, true), isNull(categories.deletedAt))),
    db
      .select({ value: count() })
      .from(products)
      .where(and(eq(products.isActive, true), isNull(products.deletedAt))),
  ]);

  const roleLabel = session ? ROLE_LABELS[session.role] : "";
  const nowLima = formatLimaDateTime(new Date());

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Hola, {session?.fullName ?? "equipo"}
            </h1>
            {roleLabel && (
              <Badge variant={isOwner ? "default" : "secondary"}>{roleLabel}</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Base del sistema de Papelería JELAM lista y conectada a Supabase.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground">
          <Clock className="size-3.5" />
          <span className="font-mono">{nowLima}</span>
        </div>
      </div>

      {/* KPIs base */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Users className="size-3.5" />
              Equipo activo
            </CardDescription>
            <CardTitle className="font-mono text-2xl font-semibold tabular-nums">
              {usersCount?.value ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Cuentas habilitadas para ingresar
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <FolderKanban className="size-3.5" />
              Categorías
            </CardDescription>
            <CardTitle className="font-mono text-2xl font-semibold tabular-nums">
              {categoriesCount?.value ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Copias, útiles, juguetes, golosinas y más
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Package className="size-3.5" />
              Productos y servicios
            </CardDescription>
            <CardTitle className="font-mono text-2xl font-semibold tabular-nums">
              {productsCount?.value ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Incluye servicios de acceso rápido
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Wallet className="size-3.5" />
              Configuración regional
            </CardDescription>
            <CardTitle className="font-mono text-2xl font-semibold">S/ PEN</CardTitle>
          </CardHeader>
          <CardContent className="font-mono text-xs text-muted-foreground">
            America/Lima · Contado
          </CardContent>
        </Card>
      </section>

      {/* Acción rápida para dueños */}
      {isOwner && (
        <Card className="border-primary/20 bg-card">
          <CardContent className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-foreground">
                Crea las cuentas de tu familia y equipo
              </p>
              <p className="text-sm text-muted-foreground">
                Agrega a tus tíos como <span className="font-medium text-foreground">Dueño / Admin</span> y a su hija o sobrina como{" "}
                <span className="font-medium text-foreground">Cajero / Apoyo</span> para ocultar costos y ganancias.
              </p>
            </div>
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/usuarios" />}
              className="shrink-0"
            >
              Gestionar equipo
              <ArrowRight className="size-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Hoja de ruta de módulos */}
      <Card>
        <CardHeader>
          <CardTitle>Hoja de ruta de implementación</CardTitle>
          <CardDescription>
            Avance módulo por módulo para ir probando cada parte en el mostrador.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2">
            {ROADMAP_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.step}
                  className="flex items-start gap-3 rounded-lg border border-border bg-background p-3.5"
                >
                  <div className="mt-0.5 shrink-0">
                    {mod.status === "done" ? (
                      <CheckCircle2 className="size-5 text-success" />
                    ) : mod.status === "next" ? (
                      <Clock className="size-5 text-warning" />
                    ) : (
                      <Circle className="size-5 text-muted-foreground/50" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        M{mod.step}
                      </span>
                      <p className="text-sm font-medium text-foreground">{mod.title}</p>
                      {mod.status === "done" && (
                        <Badge className="bg-success text-success-foreground text-[10px]">
                          Listo
                        </Badge>
                      )}
                      {mod.status === "next" && (
                        <Badge className="bg-warning text-warning-foreground text-[10px]">
                          Siguiente
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Icon className="size-3.5 shrink-0" />
                      <span>{mod.description}</span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
