import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifyPassword } from "@/lib/security/password";
import type { UserRole } from "@/lib/security/crypto";

export type AuthenticatedUser = {
  id: string;
  fullName: string;
  username: string;
  email: string | null;
  role: UserRole;
};

export async function authenticateByUsername(
  username: string,
  password: string
): Promise<AuthenticatedUser | null> {
  const normalizedUsername = username.trim().toLowerCase();

  const [user] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      username: users.username,
      email: users.email,
      passwordHash: users.passwordHash,
      role: users.role,
      isActive: users.isActive,
    })
    .from(users)
    .where(and(sql`lower(${users.username}) = ${normalizedUsername}`, isNull(users.deletedAt)))
    .limit(1);

  if (!user || !user.isActive) {
    return null;
  }

  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    return null;
  }

  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  return {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    role: user.role,
  };
}

export async function getActiveUserById(userId: string): Promise<AuthenticatedUser | null> {
  const [user] = await db
    .select({
      id: users.id,
      fullName: users.fullName,
      username: users.username,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
    })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);

  if (!user || !user.isActive) {
    return null;
  }

  return {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    role: user.role,
  };
}
