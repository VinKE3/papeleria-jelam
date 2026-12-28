import type { UserRole } from "@/lib/security/crypto";

const penFormatter = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const limaDateFormatter = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const limaDateTimeFormatter = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

export function formatPEN(value: string | number): string {
  const num = typeof value === "string" ? Number.parseFloat(value) : value;
  return penFormatter.format(Number.isFinite(num) ? num : 0);
}

export function formatLimaDate(date: Date | string): string {
  const parsed = typeof date === "string" ? new Date(date) : date;
  return limaDateFormatter.format(parsed);
}

export function formatLimaDateTime(date: Date | string): string {
  const parsed = typeof date === "string" ? new Date(date) : date;
  return limaDateTimeFormatter.format(parsed);
}

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Dueño Principal",
  admin: "Dueño / Admin",
  user: "Cajero / Apoyo",
};
