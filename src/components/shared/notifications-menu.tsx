"use client";

import { useMemo, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "cn";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCheck,
  Info,
  RefreshCw,
} from "lucide-react";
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
import type { AppNotification } from "@/features/notifications/services/notifications.service";

const CUSTOM_SYNC_EVENT = "jelam:notifications-updated";

function getStorageKey(userId: string) {
  return `jelam:notifications-read:${userId}`;
}

function subscribeReadStore(callback: () => void) {
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(CUSTOM_SYNC_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(CUSTOM_SYNC_EVENT, handler);
  };
}

function parseReadSet(raw: string): Set<string> {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === "string"));
    }
    return new Set();
  } catch {
    return new Set();
  }
}

export function NotificationsMenu({
  userId,
  notifications,
}: {
  userId: string;
  notifications: AppNotification[];
}) {
  const router = useRouter();
  const storageKey = getStorageKey(userId);

  const rawReadJson = useSyncExternalStore(
    subscribeReadStore,
    () => {
      try {
        return window.localStorage.getItem(storageKey) ?? "[]";
      } catch {
        return "[]";
      }
    },
    () => "[]"
  );

  const readSet = useMemo(() => parseReadSet(rawReadJson), [rawReadJson]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !readSet.has(n.fingerprint)),
    [notifications, readSet]
  );

  const unreadCount = unreadNotifications.length;
  const hasCriticalUnread = unreadNotifications.some((n) => n.tone === "critical");

  const persistRead = (fingerprints: string[]) => {
    try {
      const next = new Set(readSet);
      for (const fp of fingerprints) next.add(fp);
      // Mantener máximo 100 huellas recientes
      const compact = Array.from(next).slice(-100);
      window.localStorage.setItem(storageKey, JSON.stringify(compact));
      window.dispatchEvent(new Event(CUSTOM_SYNC_EVENT));
    } catch {
      // ignorar si storage está bloqueado
    }
  };

  const handleOpenNotification = (note: AppNotification) => {
    persistRead([note.fingerprint]);
    router.push(note.href);
  };

  const handleMarkAllRead = () => {
    if (unreadCount === 0) return;
    persistRead(notifications.map((n) => n.fingerprint));
    toast.success("Alertas marcadas como leídas.");
  };

  const handleRefresh = () => {
    router.refresh();
    toast.success("Alertas actualizadas.");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="relative"
            aria-label={
              unreadCount > 0
                ? `${unreadCount} notificaciones sin leer`
                : "Notificaciones"
            }
          />
        }
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span
            className={cn(
              "absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-semibold leading-4 text-primary-foreground tabular-nums ring-2 ring-background",
              hasCriticalUnread ? "bg-destructive" : "bg-primary"
            )}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-[340px] max-w-[calc(100vw-2rem)]">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between gap-2 py-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-foreground">
              Alertas del negocio
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary/12 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary tabular-nums">
                  {unreadCount} nuevas
                </span>
              )}
            </span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={handleRefresh}
                title="Actualizar alertas"
                aria-label="Actualizar alertas"
              >
                <RefreshCw className="size-3.5" />
              </Button>
              {unreadCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={handleMarkAllRead}
                  className="h-6 px-1.5 text-[11px] text-primary"
                >
                  <CheckCheck className="size-3.5" />
                  Leídas
                </Button>
              )}
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />

          {notifications.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-muted-foreground">
              Todo en orden. Sin alertas pendientes en Papelería JELAM.
            </div>
          ) : (
            <div className="max-h-[360px] overflow-y-auto">
              {notifications.map((note) => {
                const isUnread = !readSet.has(note.fingerprint);
                return (
                  <DropdownMenuItem
                    key={note.id}
                    onClick={() => handleOpenNotification(note)}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2.5",
                      isUnread && "bg-accent/40"
                    )}
                  >
                    <div className="mt-0.5 shrink-0">
                      {note.tone === "critical" ? (
                        <AlertOctagon className="size-4 text-destructive" />
                      ) : note.tone === "warning" ? (
                        <AlertTriangle className="size-4 text-warning" />
                      ) : (
                        <Info className="size-4 text-primary" />
                      )}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "truncate text-xs",
                            isUnread
                              ? "font-semibold text-foreground"
                              : "font-medium text-foreground/80"
                          )}
                        >
                          {note.title}
                        </span>
                        {isUnread && (
                          <span
                            className={cn(
                              "size-1.5 shrink-0 rounded-full",
                              note.tone === "critical" ? "bg-destructive" : "bg-primary"
                            )}
                          />
                        )}
                      </div>
                      <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                        {note.description}
                      </span>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                          {note.actionLabel}
                          <ArrowRight className="size-3" />
                        </span>
                        {note.timeLabel && (
                          <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                            {note.timeLabel.split(",")[1]?.trim() ?? note.timeLabel}
                          </span>
                        )}
                      </div>
                    </div>
                  </DropdownMenuItem>
                );
              })}
            </div>
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
