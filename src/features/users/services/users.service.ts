import { and, asc, count, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword } from "@/lib/security/password";
import type { SessionPayload, UserRole } from "@/lib/security/crypto";
import type {
  CreateUserInput,
  ResetUserPasswordInput,
  ToggleUserActiveInput,
  UpdateUserRoleInput,
} from "../schemas/user.schema";

export type SafeUserRecord = {
  id: string;
  fullName: string;
  username: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
};

export async function listUsers(): Promise<SafeUserRecord[]> {
  return db
    .select({
      id: users.id,
      fullName: users.fullName,
      username: users.username,
      role: users.role,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(isNull(users.deletedAt))
    .orderBy(asc(users.createdAt));
}

export async function createUser(input: CreateUserInput): Promise<SafeUserRecord> {
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.username}) = ${input.username}`)
    .limit(1);

  if (existing) {
    throw new Error(`El usuario "${input.username}" ya está registrado.`);
  }

  const passwordHash = await hashPassword(input.password);

  const [created] = await db
    .insert(users)
    .values({
      fullName: input.fullName,
      username: input.username,
      passwordHash,
      role: input.role,
      isActive: true,
    })
    .returning({
      id: users.id,
      fullName: users.fullName,
      username: users.username,
      role: users.role,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    });

  return created;
}

async function countActiveSuperAdmins(): Promise<number> {
  const [result] = await db
    .select({ value: count() })
    .from(users)
    .where(
      and(
        eq(users.role, "super_admin"),
        eq(users.isActive, true),
        isNull(users.deletedAt)
      )
    );
  return result?.value ?? 0;
}

export async function toggleUserActive(
  input: ToggleUserActiveInput,
  actor: SessionPayload
): Promise<SafeUserRecord> {
  if (input.targetUserId === actor.userId && !input.isActive) {
    throw new Error("No puedes desactivar tu propia cuenta.");
  }

  const [target] = await db
    .select({ id: users.id, role: users.role, isActive: users.isActive })
    .from(users)
    .where(and(eq(users.id, input.targetUserId), isNull(users.deletedAt)))
    .limit(1);

  if (!target) {
    throw new Error("Usuario no encontrado.");
  }

  if (target.role === "super_admin" && actor.role !== "super_admin") {
    throw new Error("Solo el Dueño Principal puede modificar esta cuenta.");
  }

  if (target.role === "super_admin" && !input.isActive) {
    const activeSuperAdmins = await countActiveSuperAdmins();
    if (activeSuperAdmins <= 1) {
      throw new Error("No puedes desactivar al único Dueño Principal activo.");
    }
  }

  const [updated] = await db
    .update(users)
    .set({ isActive: input.isActive, updatedAt: new Date() })
    .where(eq(users.id, input.targetUserId))
    .returning({
      id: users.id,
      fullName: users.fullName,
      username: users.username,
      role: users.role,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    });

  return updated;
}

export async function updateUserRole(
  input: UpdateUserRoleInput,
  actor: SessionPayload
): Promise<SafeUserRecord> {
  const [target] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(and(eq(users.id, input.targetUserId), isNull(users.deletedAt)))
    .limit(1);

  if (!target) {
    throw new Error("Usuario no encontrado.");
  }

  if (target.role === "super_admin") {
    const activeSuperAdmins = await countActiveSuperAdmins();
    if (activeSuperAdmins <= 1) {
      throw new Error("No puedes cambiar el rol del único Dueño Principal activo.");
    }
    if (actor.role !== "super_admin") {
      throw new Error("Solo el Dueño Principal puede modificar este rol.");
    }
  }

  if (input.targetUserId === actor.userId && input.role !== "admin" && actor.role !== "super_admin") {
    throw new Error("No puedes quitar tus propios permisos de administrador.");
  }

  const [updated] = await db
    .update(users)
    .set({ role: input.role, updatedAt: new Date() })
    .where(eq(users.id, input.targetUserId))
    .returning({
      id: users.id,
      fullName: users.fullName,
      username: users.username,
      role: users.role,
      isActive: users.isActive,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    });

  return updated;
}

export async function resetUserPassword(
  input: ResetUserPasswordInput,
  actor: SessionPayload
): Promise<{ id: string }> {
  const [target] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(and(eq(users.id, input.targetUserId), isNull(users.deletedAt)))
    .limit(1);

  if (!target) {
    throw new Error("Usuario no encontrado.");
  }

  if (target.role === "super_admin" && actor.role !== "super_admin") {
    throw new Error("Solo el Dueño Principal puede cambiar la contraseña de esta cuenta.");
  }

  const passwordHash = await hashPassword(input.newPassword);
  await db
    .update(users)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(users.id, input.targetUserId));

  return { id: target.id };
}
