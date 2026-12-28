"use client";

import { cn } from "cn";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CreditCard,
  Loader2,
  Lock,
  Smartphone,
  Trash2,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TablePagination } from "@/components/shared/table-pagination";
import { usePagination } from "@/hooks/use-pagination";
import { formatLimaDateTime, formatPEN } from "@/lib/format";
import { useCashManager } from "../hooks/use-cash-manager";
import type { CashOverview } from "../services/cash.service";
import { CashMovementDialog } from "./cash-movement-dialog";
import { CloseRegisterDialog } from "./close-register-dialog";
import { OpenRegisterDialog } from "./open-register-dialog";

const MOVEMENT_CATEGORY_LABELS: Record<string, string> = {
  sale: "Venta",
  opening_addition: "Reposición de sencillo",
  supplier_payment: "Pago a proveedor",
  operating_expense: "Gasto del local",
  owner_withdrawal: "Retiro personal",
  other: "Otro",
};

export function CashManager({
  overview,
  isOwner,
}: {
  overview: CashOverview;
  isOwner: boolean;
}) {
  const {
    openDialogOpen,
    setOpenDialogOpen,
    movementDialogOpen,
    setMovementDialogOpen,
    movementInitialType,
    openMovementDialog,
    closeDialogOpen,
    setCloseDialogOpen,
    busyMovementId,
    handleOpenRegister,
    handleAddMovement,
    handleDeleteMovement,
    handleCloseRegister,
  } = useCashManager();

  const { activeRegister, history } = overview;
  const movementsPagination = usePagination(activeRegister?.movements ?? [], 10);
  const historyPagination = usePagination(history, 10);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Caja Chica
            </h1>
            {activeRegister ? (
              <Badge
                variant="outline"
                className="border-success/25 bg-success/12 text-success"
              >
                Turno abierto
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-muted text-muted-foreground">
                Cerrada
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {activeRegister
              ? `Abierta por ${activeRegister.openedByName} el ${formatLimaDateTime(activeRegister.openedAt)}`
              : "Abre el turno diario con tu sencillo inicial para controlar ingresos, egresos y arqueo."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeRegister ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openMovementDialog("expense")}
              >
                <ArrowUpRight className="size-3.5 text-destructive" />
                Registrar egreso
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openMovementDialog("income")}
              >
                <ArrowDownLeft className="size-3.5 text-success" />
                Ingreso extra
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setCloseDialogOpen(true)}
              >
                <Lock className="size-3.5" />
                Cerrar y arquear
              </Button>
            </>
          ) : (
            <Button type="button" onClick={() => setOpenDialogOpen(true)}>
              <Wallet className="size-4" />
              Abrir caja del día
            </Button>
          )}
        </div>
      </div>

      {/* Estado abierto */}
      {activeRegister ? (
        <>
          {/* 4 KPIs del turno */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="border-primary/30 bg-card shadow-none">
              <CardContent className="flex flex-col gap-2 p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Efectivo esperado en caja</span>
                  <Banknote className="size-4 text-primary" />
                </div>
                <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {formatPEN(activeRegister.expectedCash)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Inicial + ventas efectivo + ingresos - egresos
                </p>
              </CardContent>
            </Card>

            <Card className="border-border bg-card shadow-none">
              <CardContent className="flex flex-col gap-2 p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Sencillo inicial</span>
                  <Wallet className="size-4" />
                </div>
                <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
                  {formatPEN(activeRegister.openingAmount)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Ingresos extra:{" "}
                  <span className="font-mono text-success">
                    +{formatPEN(activeRegister.manualIncomeTotal)}
                  </span>
                </p>
              </CardContent>
            </Card>

            <Card className="border-border bg-card shadow-none">
              <CardContent className="flex flex-col gap-2 p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Egresos del turno</span>
                  <ArrowUpRight className="size-4 text-destructive" />
                </div>
                <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
                  {formatPEN(activeRegister.manualExpenseTotal)}
                </p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-mono">
                    {activeRegister.movements.filter((m) => m.type === "expense").length}
                  </span>{" "}
                  salidas registradas
                </p>
              </CardContent>
            </Card>

            <Card className="border-border bg-card shadow-none">
              <CardContent className="flex flex-col gap-2 p-5">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Cobros digitales</span>
                  <Smartphone className="size-4" />
                </div>
                <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums">
                  {formatPEN(activeRegister.payments.digitalTotal)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Yape, Plin, transferencia y tarjeta
                </p>
              </CardContent>
            </Card>
          </section>

          {/* Grid 2/3 Movimientos + 1/3 Desglose pagos */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="border-border bg-card shadow-none lg:col-span-2">
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-semibold tracking-tight">
                    Movimientos manuales del turno
                  </CardTitle>
                  <CardDescription>
                    Pagos a proveedores, gastos del local, retiros o sencillo extra.
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="p-0 sm:px-6 sm:pb-6">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>Hora</TableHead>
                        <TableHead>Categoría</TableHead>
                        <TableHead>Descripción</TableHead>
                        <TableHead>Registró</TableHead>
                        <TableHead className="text-right">Monto</TableHead>
                        {isOwner && <TableHead className="w-10" />}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeRegister.movements.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={isOwner ? 6 : 5}
                            className="py-10 text-center text-sm text-muted-foreground"
                          >
                            Aún no hay ingresos o egresos manuales en este turno.
                          </TableCell>
                        </TableRow>
                      ) : (
                        movementsPagination.paginatedItems.map((mov) => (
                          <TableRow key={mov.id}>
                            <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular-nums">
                              {formatLimaDateTime(mov.createdAt).split(",")[1]?.trim() ??
                                formatLimaDateTime(mov.createdAt)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[11px]",
                                  mov.type === "income"
                                    ? "border-success/25 bg-success/12 text-success"
                                    : "border-destructive/25 bg-destructive/12 text-destructive"
                                )}
                              >
                                {MOVEMENT_CATEGORY_LABELS[mov.category] ?? mov.category}
                              </Badge>
                            </TableCell>
                            <TableCell className="max-w-[240px] truncate text-xs text-foreground">
                              {mov.description}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {mov.userName}
                            </TableCell>
                            <TableCell
                              className={cn(
                                "text-right font-mono text-xs font-semibold tabular-nums",
                                mov.type === "income" ? "text-success" : "text-destructive"
                              )}
                            >
                              {mov.type === "income" ? "+" : "-"}
                              {formatPEN(mov.amount)}
                            </TableCell>
                            {isOwner && (
                              <TableCell className="text-right">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-xs"
                                  disabled={busyMovementId === mov.id}
                                  onClick={() => handleDeleteMovement(mov.id)}
                                  aria-label="Eliminar movimiento"
                                >
                                  {busyMovementId === mov.id ? (
                                    <Loader2 className="size-3.5 animate-spin" />
                                  ) : (
                                    <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                                  )}
                                </Button>
                              </TableCell>
                            )}
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
                <TablePagination
                  page={movementsPagination.page}
                  pageSize={movementsPagination.pageSize}
                  totalItems={movementsPagination.totalItems}
                  totalPages={movementsPagination.totalPages}
                  rangeStart={movementsPagination.rangeStart}
                  rangeEnd={movementsPagination.rangeEnd}
                  onPageChange={movementsPagination.setPage}
                  onPageSizeChange={movementsPagination.handlePageSizeChange}
                  itemLabel="movimientos"
                />
              </CardContent>
            </Card>

            <Card className="border-border bg-card shadow-none">
              <CardHeader>
                <CardTitle className="text-base font-semibold tracking-tight">
                  Desglose de ventas
                </CardTitle>
                <CardDescription>
                  <span className="font-mono">{activeRegister.payments.salesCount}</span>{" "}
                  ventas completadas en este turno
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-xs">
                {[
                  {
                    label: "Efectivo (en caja)",
                    value: activeRegister.payments.cash,
                    icon: Banknote,
                  },
                  {
                    label: "Yape",
                    value: activeRegister.payments.yape,
                    icon: Smartphone,
                  },
                  {
                    label: "Plin",
                    value: activeRegister.payments.plin,
                    icon: Smartphone,
                  },
                  {
                    label: "Transferencia",
                    value: activeRegister.payments.transfer,
                    icon: ArrowDownLeft,
                  },
                  {
                    label: "Tarjeta",
                    value: activeRegister.payments.card,
                    icon: CreditCard,
                  },
                ].map((row) => {
                  const Icon = row.icon;
                  return (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-3 py-2"
                    >
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <Icon className="size-3.5" />
                        {row.label}
                      </span>
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        {formatPEN(row.value)}
                      </span>
                    </div>
                  );
                })}

                <div className="mt-1 flex items-center justify-between border-t border-border pt-3 text-sm font-semibold">
                  <span>Total ventas turno</span>
                  <span className="font-mono tabular-nums">
                    {formatPEN(activeRegister.payments.totalSales)}
                  </span>
                </div>
              </CardContent>
            </Card>
          </section>
        </>
      ) : (
        <Card className="border-dashed border-border bg-card shadow-none">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-xl border border-border bg-muted/60 text-muted-foreground">
              <Wallet className="size-6" />
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-base font-semibold text-foreground">
                No hay una caja chica abierta
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                Abre el turno del día registrando tu sencillo inicial. Desde ahí podrás
                anotar pagos a proveedores, gastos y al final hacer el arqueo.
              </p>
            </div>
            <Button type="button" onClick={() => setOpenDialogOpen(true)}>
              <Wallet className="size-4" />
              Abrir caja del día
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Historial de cierres */}
      <Card className="border-border bg-card shadow-none">
        <CardHeader>
          <CardTitle className="text-base font-semibold tracking-tight">
            Historial de cierres diarios
          </CardTitle>
          <CardDescription>
            Últimos <span className="font-mono">{history.length}</span> arqueos guardados en
            Supabase.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:px-6 sm:pb-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Apertura</TableHead>
                  <TableHead>Cierre</TableHead>
                  <TableHead>Responsable</TableHead>
                  <TableHead className="text-right">Inicial</TableHead>
                  <TableHead className="text-right">Esperado</TableHead>
                  <TableHead className="text-right">Contado</TableHead>
                  <TableHead className="text-right">Diferencia</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      Todavía no hay cierres de caja registrados.
                    </TableCell>
                  </TableRow>
                ) : (
                  historyPagination.paginatedItems.map((item) => {
                    const isExact = Math.abs(item.difference) < 0.005;
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular-nums">
                          {formatLimaDateTime(item.openedAt)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted-foreground tabular-nums">
                          {item.closedAt ? formatLimaDateTime(item.closedAt) : "—"}
                        </TableCell>
                        <TableCell className="text-xs text-foreground">
                          {item.closedByName ?? item.openedByName}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          {formatPEN(item.openingAmount)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs tabular-nums">
                          {formatPEN(item.expectedCash)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                          {formatPEN(item.countedCash)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant="outline"
                            className={cn(
                              "font-mono text-[11px] tabular-nums",
                              isExact && "border-success/25 bg-success/12 text-success",
                              !isExact &&
                                item.difference > 0 &&
                                "border-warning/25 bg-warning/15 text-warning",
                              !isExact &&
                                item.difference < 0 &&
                                "border-destructive/25 bg-destructive/12 text-destructive"
                            )}
                          >
                            {isExact
                              ? "Exacto"
                              : item.difference > 0
                                ? `+${formatPEN(item.difference)}`
                                : `-${formatPEN(Math.abs(item.difference))}`}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            page={historyPagination.page}
            pageSize={historyPagination.pageSize}
            totalItems={historyPagination.totalItems}
            totalPages={historyPagination.totalPages}
            rangeStart={historyPagination.rangeStart}
            rangeEnd={historyPagination.rangeEnd}
            onPageChange={historyPagination.setPage}
            onPageSizeChange={historyPagination.handlePageSizeChange}
            itemLabel="cierres"
          />
        </CardContent>
      </Card>

      {/* Diálogos */}
      <OpenRegisterDialog
        open={openDialogOpen}
        onOpenChange={setOpenDialogOpen}
        onSubmit={handleOpenRegister}
      />

      {activeRegister && (
        <>
          <CashMovementDialog
            open={movementDialogOpen}
            onOpenChange={setMovementDialogOpen}
            initialType={movementInitialType}
            availableCash={activeRegister.expectedCash}
            onSubmit={handleAddMovement}
          />
          <CloseRegisterDialog
            open={closeDialogOpen}
            onOpenChange={setCloseDialogOpen}
            register={activeRegister}
            onSubmit={handleCloseRegister}
          />
        </>
      )}
    </div>
  );
}
