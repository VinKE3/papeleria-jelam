"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "cn";
import {
  BarChart3,
  Home,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  Store,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

export type ShellUser = {
  id: string;
  fullName: string;
  username: string;
  role: UserRole;
};

type NavItem = {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
  ready?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { label: "Inicio", href: "/dashboard", icon: Home, ready: true },
  { label: "Punto de Venta", href: "/dashboard/pos", icon: ShoppingCart },
  { label: "Caja Chica", href: "/dashboard/caja", icon: Wallet },
  { label: "Productos", href: "/dashboard/productos", icon: Package },
  { label: "Compras", href: "/dashboard/compras", icon: Truck, ownerOnly: true },
  { label: "Reportes", href: "/dashboard/reportes", icon: BarChart3, ownerOnly: true },
  {
    label: "Equipo y Roles",
    href: "/dashboard/usuarios",
    icon: Users,
    ownerOnly: true,
    ready: true,
  },
];

function SidebarContent({
  user,
  pathname,
  onNavigate,
}: {
  user: ShellUser;
  pathname: string;
  onNavigate?: () => void;
}) {
  const isOwner = user.role === "admin" || user.role === "super_admin";
  const visibleItems = NAV_ITEMS.filter((item) => !item.ownerOnly || isOwner);

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 items-center gap-3 border-b border-sidebar-border px-4">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <Store className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight">Papelería JELAM</p>
          <p className="truncate font-mono text-[11px] text-muted-foreground">
            PEN (S/) · Lima
          </p>
        </div>
      </div>

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3" aria-label="Menú principal">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);

          if (!item.ready) {
            return (
              <div
                key={item.href}
                className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground/70"
                aria-disabled="true"
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="size-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-normal">
                  Próx.
                </Badge>
              </div>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground"
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="mb-2 flex flex-col gap-1 rounded-lg bg-muted/60 px-3 py-2.5">
          <p className="truncate text-sm font-medium text-foreground">{user.fullName}</p>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-xs text-muted-foreground">
              @{user.username}
            </span>
            <Badge variant={isOwner ? "default" : "secondary"} className="shrink-0 text-[10px]">
              {ROLE_LABELS[user.role]}
            </Badge>
          </div>
        </div>

        <form action={logoutAction}>
          <Button type="submit" variant="outline" className="w-full justify-start gap-2">
            <LogOut className="size-4" />
            Cerrar sesión
          </Button>
        </form>
      </div>
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar escritorio */}
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border md:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent user={user} pathname={pathname} />
        </div>
      </aside>

      {/* Contenido principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior móvil */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card px-4 md:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Store className="size-4" />
            </div>
            <span className="text-sm font-semibold text-foreground">Papelería JELAM</span>
          </div>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={<Button variant="outline" size="icon-sm" aria-label="Abrir menú" />}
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
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
