"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  KeyRound,
  Loader2,
  Plus,
  UserCheck,
  UserMinus,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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
import { ROLE_LABELS, formatLimaDateTime } from "@/lib/format";
import type { UserRole } from "@/lib/security/crypto";
import { useUsersManager } from "../hooks/use-users-manager";
import {
  createUserSchema,
  type CreateUserInput,
} from "../schemas/user.schema";
import type { SafeUserRecord } from "../services/users.service";

const resetPasswordFormSchema = z
  .object({
    newPassword: z
      .string()
      .min(6, "La contraseña debe tener al menos 6 caracteres")
      .max(128, "Contraseña demasiado larga"),
  })
  .strict();

type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;

type UsersManagerProps = {
  users: SafeUserRecord[];
  currentUserId: string;
  currentUserRole: UserRole;
};

function CreateUserForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (values: CreateUserInput) => Promise<boolean>;
  onCancel: () => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      fullName: "",
      username: "",
      role: "user",
      password: "",
    },
  });

  const submitHandler = async (values: CreateUserInput) => {
    const ok = await onSubmit(values);
    if (ok) reset();
  };

  return (
    <form onSubmit={handleSubmit(submitHandler)} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="fullName" className="text-sm font-medium text-foreground">
          Nombre completo
        </label>
        <Input
          id="fullName"
          placeholder="Ej. María López"
          disabled={isSubmitting}
          {...register("fullName")}
        />
        {errors.fullName && (
          <p className="text-xs text-destructive">{errors.fullName.message}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="new-username" className="text-sm font-medium text-foreground">
          Usuario para iniciar sesión
        </label>
        <Input
          id="new-username"
          placeholder="Ej. maria.cajera"
          className="font-mono"
          disabled={isSubmitting}
          {...register("username")}
        />
        {errors.username && (
          <p className="text-xs text-destructive">{errors.username.message}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="new-role" className="text-sm font-medium text-foreground">
          Rol en la papelería
        </label>
        <select
          id="new-role"
          disabled={isSubmitting}
          className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          {...register("role")}
        >
          <option value="user">Cajero / Apoyo (sin costos ni ganancias)</option>
          <option value="admin">Dueño / Admin (acceso total)</option>
        </select>
        {errors.role && <p className="text-xs text-destructive">{errors.role.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="new-password" className="text-sm font-medium text-foreground">
          Contraseña inicial
        </label>
        <Input
          id="new-password"
          type="password"
          placeholder="Mínimo 6 caracteres"
          disabled={isSubmitting}
          {...register("password")}
        />
        {errors.password && (
          <p className="text-xs text-destructive">{errors.password.message}</p>
        )}
      </div>

      <DialogFooter className="mt-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          Crear usuario
        </Button>
      </DialogFooter>
    </form>
  );
}

function ResetPasswordForm({
  target,
  onSubmit,
  onCancel,
}: {
  target: SafeUserRecord;
  onSubmit: (targetUserId: string, newPassword: string) => Promise<boolean>;
  onCancel: () => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: {
      newPassword: "",
    },
  });

  const submitHandler = async (values: ResetPasswordFormValues) => {
    const ok = await onSubmit(target.id, values.newPassword);
    if (ok) reset();
  };

  return (
    <form onSubmit={handleSubmit(submitHandler)} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="reset-password" className="text-sm font-medium text-foreground">
          Nueva contraseña para <span className="font-mono">@{target.username}</span>
        </label>
        <Input
          id="reset-password"
          type="password"
          placeholder="Mínimo 6 caracteres"
          autoFocus
          disabled={isSubmitting}
          {...register("newPassword")}
        />
        {errors.newPassword && (
          <p className="text-xs text-destructive">{errors.newPassword.message}</p>
        )}
      </div>

      <DialogFooter className="mt-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          Guardar contraseña
        </Button>
      </DialogFooter>
    </form>
  );
}

export function UsersManager({
  users,
  currentUserId,
  currentUserRole,
}: UsersManagerProps) {
  const {
    createOpen,
    setCreateOpen,
    resetTarget,
    setResetTarget,
    busyUserId,
    handleCreateUser,
    handleToggleActive,
    handleResetPassword,
  } = useUsersManager();

  const usersPagination = usePagination(users, 10);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Equipo y Roles
          </h1>
          <p className="text-sm text-muted-foreground">
            Administra quién puede ingresar al sistema y qué información puede ver.
          </p>
        </div>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger render={<Button />}>
            <Plus className="size-4" />
            Nuevo usuario
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Agregar miembro al equipo</DialogTitle>
              <DialogDescription>
                Los usuarios Cajero / Apoyo no pueden ver costos de compra ni ganancias.
              </DialogDescription>
            </DialogHeader>
            <CreateUserForm
              onSubmit={handleCreateUser}
              onCancel={() => setCreateOpen(false)}
            />
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Usuarios registrados</CardTitle>
          <CardDescription>
            Total: <span className="font-mono font-medium">{users.length}</span> cuentas en
            Papelería JELAM
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:px-6 sm:pb-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Último acceso</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usersPagination.paginatedItems.map((user) => {
                  const isSelf = user.id === currentUserId;
                  const canModify =
                    user.role !== "super_admin" || currentUserRole === "super_admin";
                  const isBusy = busyUserId === user.id;

                  return (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium text-foreground">
                        <div className="flex items-center gap-2">
                          <span>{user.fullName}</span>
                          {isSelf && (
                            <Badge variant="outline" className="text-[10px]">
                              Tú
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        @{user.username}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            user.role === "super_admin" || user.role === "admin"
                              ? "default"
                              : "secondary"
                          }
                        >
                          {ROLE_LABELS[user.role]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            user.isActive
                              ? "bg-success text-success-foreground"
                              : "bg-muted text-muted-foreground"
                          }
                        >
                          {user.isActive ? "Activo" : "Inactivo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {user.lastLoginAt ? formatLimaDateTime(user.lastLoginAt) : "Sin acceso"}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={!canModify || isBusy}
                            onClick={() => setResetTarget(user)}
                          >
                            <KeyRound className="size-3.5" />
                            Clave
                          </Button>
                          {!isSelf && (
                            <Button
                              type="button"
                              variant={user.isActive ? "destructive" : "outline"}
                              size="sm"
                              disabled={!canModify || isBusy}
                              onClick={() => handleToggleActive(user)}
                            >
                              {isBusy ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : user.isActive ? (
                                <UserMinus className="size-3.5" />
                              ) : (
                                <UserCheck className="size-3.5" />
                              )}
                              {user.isActive ? "Desactivar" : "Activar"}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <TablePagination
            page={usersPagination.page}
            pageSize={usersPagination.pageSize}
            totalItems={usersPagination.totalItems}
            totalPages={usersPagination.totalPages}
            rangeStart={usersPagination.rangeStart}
            rangeEnd={usersPagination.rangeEnd}
            onPageChange={usersPagination.setPage}
            onPageSizeChange={usersPagination.handlePageSizeChange}
            itemLabel="usuarios"
          />
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open) setResetTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restablecer contraseña</DialogTitle>
            <DialogDescription>
              Asigna una nueva contraseña temporal para {resetTarget?.fullName}.
            </DialogDescription>
          </DialogHeader>
          {resetTarget && (
            <ResetPasswordForm
              target={resetTarget}
              onSubmit={handleResetPassword}
              onCancel={() => setResetTarget(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
