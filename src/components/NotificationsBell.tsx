import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Check, CheckCheck, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useI18n, relativeTime, type DictKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { displayName, initialsOf } from "@/lib/tasks";
import {
  countUnreadNotifications,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  deleteNotification,
  type NotificationWithActor,
} from "@/lib/notifications";

export function NotificationsBell() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: unread = 0 } = useQuery({
    queryKey: ["notif-unread", user?.id],
    queryFn: () => countUnreadNotifications(user!.id),
    enabled: !!user,
    refetchInterval: 60_000,
  });

  const { data: items = [] } = useQuery({
    queryKey: ["notif-list", user?.id],
    queryFn: () => fetchNotifications(user!.id, 100),
    enabled: !!user,
  });

  // Realtime
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`notifications:${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => {
          qc.invalidateQueries({ queryKey: ["notif-unread", user.id] });
          qc.invalidateQueries({ queryKey: ["notif-list", user.id] });
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, qc]);

  const markOne = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notif-unread", user?.id] });
      qc.invalidateQueries({ queryKey: ["notif-list", user?.id] });
    },
  });

  const markAll = useMutation({
    mutationFn: () => markAllNotificationsRead(user!.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notif-unread", user?.id] });
      qc.invalidateQueries({ queryKey: ["notif-list", user?.id] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteNotification(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notif-unread", user?.id] });
      qc.invalidateQueries({ queryKey: ["notif-list", user?.id] });
    },
  });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("notif.title")} className="relative">
          <Bell className="size-5" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -end-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-[color:oklch(0.25_0.04_175)]">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,420px)] overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <div className="text-sm font-semibold">{t("notif.title")}</div>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs"
            onClick={() => markAll.mutate()}
            disabled={unread === 0 || markAll.isPending}
          >
            <CheckCheck className="size-3.5" />
            {t("notif.mark_all")}
          </Button>
        </div>
        <div className="relative">
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 bg-linear-to-b from-popover to-transparent" />
          <ScrollArea className="h-[min(70vh,520px)]">
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">
              {t("notif.empty")}
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((n) => (
                <NotifRow
                  key={n.id}
                  n={n}
                  lang={lang}
                  t={t}
                  onRead={() => !n.read_at && markOne.mutate(n.id)}
                  onDelete={() => remove.mutate(n.id)}
                />
              ))}
            </ul>
          )}
          </ScrollArea>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-6 bg-linear-to-t from-popover to-transparent" />
        </div>
      </PopoverContent>
    </Popover>
  );
}

function NotifRow({
  n,
  lang,
  t,
  onRead,
  onDelete,
}: {
  n: NotificationWithActor;
  lang: "ar" | "en";
  t: (k: DictKey) => string;
  onRead: () => void;
  onDelete: () => void;
}) {
  const name = n.actor ? displayName(n.actor, lang) : "";
  const kindLabel = t(`notif.kind.${n.kind}` as DictKey);
  return (
    <li className={`group relative ${n.read_at ? "" : "bg-primary-soft/40"}`}>
      <Link
        to={n.url || "/dashboard"}
        onClick={onRead}
        className="flex items-start gap-3 px-3 py-2.5 hover:bg-muted/50"
      >
        <Avatar className="size-8 shrink-0">
          {n.actor?.avatar_url && <AvatarImage src={n.actor.avatar_url} />}
          <AvatarFallback className="bg-primary-soft text-primary text-[10px]">
            {initialsOf(name || "·")}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-primary">{kindLabel}</span>
            {!n.read_at && <span className="size-1.5 rounded-full bg-gold" />}
          </div>
          <div className="mt-0.5 text-sm font-medium leading-snug">{n.title}</div>
          {n.body && (
            <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</div>
          )}
          <div className="mt-1 text-[11px] text-muted-foreground">
            {name && <span>{name} · </span>}
            {relativeTime(n.created_at, lang)}
          </div>
        </div>
      </Link>
      <div className="absolute end-2 top-2 hidden gap-1 group-hover:flex">
        {!n.read_at && (
          <button
            onClick={(e) => { e.preventDefault(); onRead(); }}
            className="rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground"
            aria-label="Mark read"
          >
            <Check className="size-3.5" />
          </button>
        )}
        <button
          onClick={(e) => { e.preventDefault(); onDelete(); }}
          className="rounded p-1 text-muted-foreground hover:bg-background hover:text-destructive"
          aria-label="Delete"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </li>
  );
}