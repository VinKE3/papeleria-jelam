"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  createUserAction,
  resetUserPasswordAction,
  toggleUserActiveAction,
} from "../actions/users.actions";
import type { CreateUserInput } from "../schemas/user.schema";
import type { SafeUserRecord } from "../services/users.service";

export function useUsersManager() {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<SafeUserRecord | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const handleCreateUser = async (values: CreateUserInput): Promise<boolean> => {
    const result = await createUserAction(values);
    if (!result.success) {
      toast.error(result.error);
      return false;
    }

    toast.success(`Usuario "@${result.data.username}" creado correctamente.`);
    setCreateOpen(false);
    router.refresh();
    return true;
  };

  const handleToggleActive = async (user: SafeUserRecord) => {
    setBusyUserId(user.id);
    try {
      const result = await toggleUserActiveAction({
        targetUserId: user.id,
        isActive: !user.isActive,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }

      toast.success(
        result.data.isActive
          ? `Cuenta "@${result.data.username}" reactivada.`
          : `Cuenta "@${result.data.username}" desactivada.`
      );
      router.refresh();
    } finally {
      setBusyUserId(null);
    }
  };

  const handleResetPassword = async (
    targetUserId: string,
    newPassword: string
  ): Promise<boolean> => {
    const result = await resetUserPasswordAction({ targetUserId, newPassword });
    if (!result.success) {
      toast.error(result.error);
      return false;
    }

    toast.success("Contraseña actualizada correctamente.");
    setResetTarget(null);
    return true;
  };

  return {
    createOpen,
    setCreateOpen,
    resetTarget,
    setResetTarget,
    busyUserId,
    handleCreateUser,
    handleToggleActive,
    handleResetPassword,
  };
}
