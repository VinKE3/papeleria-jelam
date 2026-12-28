"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  BarChart3,
  Home,
  Monitor,
  Moon,
  Package,
  Search,
  ShoppingCart,
  Sun,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { formatPEN } from "@/lib/format";
import type { UserRole } from "@/lib/security/crypto";

export type QuickSearchItem = {
  id: string;
  name: string;
  sku: string;
  salePrice: string;
  categoryName: string | null;
  type: "product" | "service";
};

type CommandMenuProps = {
  role: UserRole;
  items: QuickSearchItem[];
};

export function CommandMenu({ role, items }: CommandMenuProps) {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const { setTheme } = useTheme();
  const isOwner = role === "admin" || role === "super_admin";

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const runCommand = React.useCallback((command: () => void) => {
    setOpen(false);
    command();
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-8 w-full max-w-[260px] items-center justify-between gap-2 rounded-lg border border-border bg-muted/50 px-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label="Abrir búsqueda rápida"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="size-3.5 shrink-0" />
          <span className="hidden truncate sm:inline">Buscar o navegar...</span>
          <span className="truncate sm:hidden">Buscar</span>
        </span>
        <kbd className="hidden rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-flex">
          Ctrl K
        </kbd>
      </button>

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Búsqueda rápida"
        description="Navega por Papelería JELAM o busca productos y servicios"
      >
        <Command>
          <CommandInput placeholder="Escribe un módulo, producto o acción..." />
          <CommandList>
            <CommandEmpty>No se encontraron resultados.</CommandEmpty>

            <CommandGroup heading="Navegación">
              <CommandItem onSelect={() => runCommand(() => router.push("/dashboard"))}>
                <Home className="size-4" />
                <span>Inicio (Panel general)</span>
              </CommandItem>
              <CommandItem
                onSelect={() => runCommand(() => router.push("/dashboard/pos"))}
              >
                <ShoppingCart className="size-4" />
                <span>Punto de Venta (POS)</span>
              </CommandItem>
              <CommandItem
                onSelect={() => runCommand(() => router.push("/dashboard/caja"))}
              >
                <Wallet className="size-4" />
                <span>Caja Chica</span>
              </CommandItem>
              <CommandItem
                onSelect={() => runCommand(() => router.push("/dashboard/productos"))}
              >
                <Package className="size-4" />
                <span>Productos y Servicios</span>
              </CommandItem>
              {isOwner && (
                <>
                  <CommandItem
                    onSelect={() => runCommand(() => router.push("/dashboard/compras"))}
                  >
                    <Truck className="size-4" />
                    <span>Compras y Kardex</span>
                  </CommandItem>
                  <CommandItem
                    onSelect={() => runCommand(() => router.push("/dashboard/reportes"))}
                  >
                    <BarChart3 className="size-4" />
                    <span>Reportes y Ganancias</span>
                  </CommandItem>
                  <CommandItem
                    onSelect={() => runCommand(() => router.push("/dashboard/usuarios"))}
                  >
                    <Users className="size-4" />
                    <span>Equipo y Roles</span>
                  </CommandItem>
                </>
              )}
            </CommandGroup>

            {items.length > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup heading="Catálogo rápido (precios de venta)">
                  {items.map((item) => (
                    <CommandItem
                      key={item.id}
                      value={`${item.name} ${item.sku} ${item.categoryName ?? ""}`}
                      onSelect={() =>
                        runCommand(() =>
                          router.push(
                            `/dashboard/productos?q=${encodeURIComponent(item.sku)}`
                          )
                        )
                      }
                    >
                      <Package className="size-4 shrink-0 text-muted-foreground" />
                      <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                        <span className="truncate">{item.name}</span>
                        <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                          {formatPEN(item.salePrice)}
                        </span>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}

            <CommandSeparator />
            <CommandGroup heading="Apariencia">
              <CommandItem onSelect={() => runCommand(() => setTheme("light"))}>
                <Sun className="size-4" />
                <span>Tema claro</span>
              </CommandItem>
              <CommandItem onSelect={() => runCommand(() => setTheme("dark"))}>
                <Moon className="size-4" />
                <span>Tema oscuro</span>
              </CommandItem>
              <CommandItem onSelect={() => runCommand(() => setTheme("system"))}>
                <Monitor className="size-4" />
                <span>Tema del sistema</span>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
