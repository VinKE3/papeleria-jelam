"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { env } from "@/env";
import { SESSION_COOKIE_NAME } from "@/lib/security/action-guard";
import { signPayload, type UserRole } from "@/lib/security/crypto";
import { getClientIp } from "@/lib/security/get-client-ip";
import { authLimiter } from "@/lib/security/rate-limit";
import { loginSchema } from "../schemas/auth.schema";
import { authenticateByUsername } from "../services/auth.service";

export type LoginActionResult =
  | { success: true; data: { role: UserRole; fullName: string } }
  | { success: false; error: string };

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export async function loginAction(rawData: unknown): Promise<LoginActionResult> {
  try {
    const ip = await getClientIp();
    const rateCheck = authLimiter.check(`login:${ip}`);
    if (!rateCheck.success) {
      return {
        success: false,
        error: `Demasiados intentos. Espera ${rateCheck.resetInSeconds} segundos antes de volver a intentar.`,
      };
    }

    const parsed = loginSchema.parse(rawData);
    const user = await authenticateByUsername(parsed.username, parsed.password);

    if (!user) {
      return {
        success: false,
        error: "Usuario o contraseña incorrectos, o cuenta desactivada.",
      };
    }

    const token = await signPayload(
      {
        userId: user.id,
        role: user.role,
        email: user.email ?? undefined,
        fullName: user.fullName,
      },
      { expiresInSeconds: SESSION_MAX_AGE_SECONDS }
    );

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return {
      success: true,
      data: {
        role: user.role,
        fullName: user.fullName,
      },
    };
  } catch (err: unknown) {
    if (err instanceof z.ZodError) {
      return {
        success: false,
        error: err.issues[0]?.message ?? "Revisa los datos ingresados.",
      };
    }
    console.error("[Login Action Error]:", err);
    return {
      success: false,
      error: "No se pudo iniciar sesión en este momento.",
    };
  }
}

export async function logoutAction(): Promise<never> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  redirect("/login");
}
