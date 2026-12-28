"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "cn";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  ChevronRight,
  Home,
  Info,
  LogOut,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ShoppingCart,
  Store,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { logoutAction } from "@/features/auth/actions/auth.actions";
import { ROLE_LABELS } from "@/lib/format";
import type { UserRole } from "@/lib/security/crypto";
import { CommandMenu, type QuickSearchItem } from "./command-menu";
import { ThemeToggle } from "./theme-toggle";

export type ShellUser = {
  id: string;
  fullName: string;
  username: string;
  role: UserRole;
};

export type ShellNotification = {
  id: string;
  title: string;
  description: string;
  tone: "warning" | "info";
  href?: string;
};

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
  ready?: boolean;
};

type NavSection = {
  title: string;
  items: NavItem[];
};

const NAV_SECTIONS: NavSection[] = [
  {
    title: "Operación",
    items: [
      { label: "Inicio", href: "/dashboard", icon: Home, ready: true },
      { label: "Punto de Venta", href: "/dashboard/pos", icon: ShoppingCart, ready: true },
      { label: "Caja Chica", href: "/dashboard/caja", icon: Wallet, ready: true },
    ],
  },
  {
    title: "Inventario",
    items: [
      { label: "Productos", href: "/dashboard/productos", icon: Package, ready: true },
      { label: "Compras", href: "/dashboard/compras", icon: Truck, ownerOnly: true, ready: true },
    ],
  },
  {
    title: "Gestión",
    items: [
      { label: "Reportes", href: "/dashboard/reportes", icon: BarChart3, ownerOnly: true, ready: true },
      {
        label: "Equipo y Roles",
        href: "/dashboard/usuarios",
        icon: Users,
        ownerOnly: true,
        ready: true,
      },
    ],
  },
];

const ROUTE_LABELS: Record<string, string> = {
  "/dashboard": "Panel general",
  "/dashboard/usuarios": "Equipo y Roles",
  "/dashboard/pos": "Punto de Venta",
  "/dashboard/caja": "Caja Chica",
  "/dashboard/productos": "Productos",
  "/dashboard/compras": "Compras",
  "/dashboard/reportes": "Reportes",
};

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PJ";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function SidebarContent({
  user,
  pathname,
  collapsed = false,
  onNavigate,
}: {
  user: ShellUser;
  pathname: string;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const isOwner = user.role === "admin" || user.role === "super_admin";

  const visibleSections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.ownerOnly || isOwner),
  })).filter((section) => section.items.length > 0);

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-sidebar-border",
          collapsed ? "justify-center px-2" : "gap-2.5 px-4"
        )}
      >
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
          <Store className="size-4" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight tracking-tight">
              Papelería JELAM
            </p>
            <p className="truncate font-mono text-[10px] text-muted-foreground">
              PEN (S/) · America/Lima
            </p>
          </div>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav
        className={cn(
          "flex flex-1 flex-col gap-5 overflow-y-auto py-4",
          collapsed ? "px-2" : "px-3"
        )}
        aria-label="Menú principal"
      >
        {visibleSections.map((section) => (
          <div key={section.title} className="flex flex-col gap-1">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                {section.title}
              </p>
            )}

            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname.startsWith(item.href);

              if (!item.ready) {
                return (
                  <div
                    key={item.href}
                    title={collapsed ? `${item.label} (Próx.)` : undefined}
                    className={cn(
                      "flex items-center rounded-lg py-2 text-sm text-muted-foreground/60",
                      collapsed ? "justify-center px-2" : "justify-between gap-2 px-2.5"
                    )}
                    aria-disabled="true"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="size-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!collapsed && (
                      <Badge
                        variant="outline"
                        className="px-1.5 py-0 text-[10px] font-normal text-muted-foreground"
                      >
                        Próx.
                      </Badge>
                    )}
                  </div>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    "flex items-center rounded-lg py-2 text-sm font-medium transition-colors",
                    collapsed ? "justify-center px-2" : "gap-2.5 px-2.5",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-xs"
                      : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      isActive ? "text-sidebar-primary" : "text-muted-foreground"
                    )}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Profile footer */}
      <div className="border-t border-sidebar-border p-3">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <div
              className="flex size-8 items-center justify-center rounded-full bg-primary/12 text-xs font-semibold text-primary"
              title={`${user.fullName} (@${user.username})`}
            >
              {getInitials(user.fullName)}
            </div>
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="icon-sm"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
              >
                <LogOut className="size-4 text-muted-foreground" />
              </Button>
            </form>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2.5 rounded-lg bg-muted/60 p-2">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/12 text-xs font-semibold text-primary">
                {getInitials(user.fullName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground">
                  {user.fullName}
                </p>
                <p className="truncate font-mono text-[10px] text-muted-foreground">
                  @{user.username} · {ROLE_LABELS[user.role]}
                </p>
              </div>
            </div>
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground"
              >
                <LogOut className="size-3.5" />
                Cerrar sesión
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export function AppShell({
  user,
  notifications = [],
  quickSearchItems = [],
  children,
}: {
  user: ShellUser;
  notifications?: ShellNotification[];
  quickSearchItems?: QuickSearchItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const currentLabel = ROUTE_LABELS[pathname] ?? "Panel general";
  const hasUnread = notifications.length > 0;

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar escritorio colapsable */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-sidebar-border transition-[width] duration-200 ease-in-out md:block",
          collapsed ? "w-[68px]" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent user={user} pathname={pathname} collapsed={collapsed} />
        </div>
      </aside>

      {/* Columna principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header superior estilo Linear / Vercel */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-md md:px-6">
          <div className="flex min-w-0 items-center gap-2">
            {/* Botón colapsar (escritorio) */}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="hidden text-muted-foreground hover:text-foreground md:inline-flex"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? "Expandir menú lateral" : "Colapsar menú lateral"}
            >
              {collapsed ? (
                <PanelLeftOpen className="size-4" />
              ) : (
                <PanelLeftClose className="size-4" />
              )}
            </Button>

            {/* Menú Sheet (móvil) */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="md:hidden"
                    aria-label="Abrir menú"
                  />
                }
              >
                <Menu className="size-4" />
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0" showCloseButton={false}>
                <SheetHeader className="sr-only">
                  <SheetTitle>Menú de navegación</SheetTitle>
                </SheetHeader>
                <SidebarContent
                  user={user}
                  pathname={pathname}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            {/* Breadcrumbs */}
            <nav
              aria-label="Ruta de navegación"
              className="flex min-w-0 items-center gap-1.5 text-sm"
            >
              <span className="hidden truncate text-muted-foreground sm:inline">
                Papelería JELAM
              </span>
              <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground/60 sm:inline" />
              <span className="truncate font-medium text-foreground">{currentLabel}</span>
            </nav>
          </div>

          {/* Controles derechos */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <CommandMenu role={user.role} items={quickSearchItems} />

            <ThemeToggle />

            {/* Campana de notificaciones */}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="relative"
                    aria-label="Ver notificaciones"
                  />
                }
              >
                <Bell className="size-4" />
                {hasUnread && (
                  <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary ring-2 ring-background" />
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="flex items-center justify-between">
                    <span>Alertas del negocio</span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {notifications.length}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {notifications.length === 0 ? (
                    <div className="px-2 py-4 text-center text-xs text-muted-foreground">
                      Todo en orden. Sin alertas pendientes.
                    </div>
                  ) : (
                    notifications.map((note) => (
                      <DropdownMenuItem
                        key={note.id}
                        className="flex items-start gap-2.5 py-2.5"
                      >
                        {note.tone === "warning" ? (
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                        ) : (
                          <Info className="mt-0.5 size-4 shrink-0 text-primary" />
                        )}
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span className="text-xs font-medium text-foreground">
                            {note.title}
                          </span>
                          <span className="text-[11px] leading-snug text-muted-foreground">
                            {note.description}
                          </span>
                        </div>
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
