import { useQuery } from "@tanstack/react-query";
import { Trophy, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useI18n, formatNumber } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type LeaderRow = {
  user_id: string;
  full_name_ar: string | null;
  full_name_en: string | null;
  avatar_url: string | null;
  department_id: string | null;
  total_points: number;
  month_points: number;
};

const MEDALS = ["text-gold", "text-muted-foreground", "text-amber-700"];

/**
 * محرك التحفيز — points earned exclusively from approval-gated events
 * (approved contributions +10, approved حفظ الحق claims +15, completed
 * tasks +20, on-time bonus +10). Backed by public.get_points_leaderboard.
 */
export function PointsLeaderboard({
  departmentId,
  limit = 5,
  className,
}: {
  departmentId?: string | null;
  limit?: number;
  className?: string;
}) {
  const { t, lang } = useI18n();
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["points-leaderboard", departmentId ?? "all", limit],
    queryFn: async (): Promise<LeaderRow[]> => {
      const { data, error } = await supabase.rpc("get_points_leaderboard", {
        _department_id: departmentId ?? null,
        _limit: Math.max(limit, 20), // fetch extra so "my rank" resolves even outside top N
      });
      if (error) throw error;
      return (data ?? []) as LeaderRow[];
    },
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <div className={cn("space-y-2", className)}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  const rows = data ?? [];
  const top = rows.slice(0, limit);
  const myIdx = rows.findIndex((r) => r.user_id === user?.id);
  const me = myIdx >= 0 ? rows[myIdx] : null;

  if (rows.length === 0) {
    return (
      <div
        className={cn(
          "rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground",
          className,
        )}
      >
        <Sparkles className="mx-auto mb-1 size-4" />
        {t("points.empty")}
      </div>
    );
  }

  const displayName = (r: LeaderRow) =>
    (lang === "ar" ? r.full_name_ar : r.full_name_en) ?? r.full_name_ar ?? "—";

  return (
    <div className={cn("space-y-1.5", className)}>
      {top.map((r, i) => {
        const isMe = r.user_id === user?.id;
        return (
          <div
            key={r.user_id}
            className={cn(
              "flex items-center gap-3 rounded-md border p-2.5",
              isMe ? "border-primary/40 bg-primary/5" : "border-border",
            )}
          >
            <Trophy className={cn("size-4 shrink-0", MEDALS[i] ?? "text-muted-foreground/50")} />
            <Avatar className="size-7">
              <AvatarImage src={r.avatar_url ?? undefined} />
              <AvatarFallback className="text-[10px]">{displayName(r).slice(0, 2)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">
                {displayName(r)}
                {isMe && <span className="ms-1 text-xs text-primary">({t("points.you")})</span>}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t("points.this_month")}: {formatNumber(r.month_points, lang)}
              </div>
            </div>
            <div className="text-end">
              <div className="text-sm font-bold tabular-nums text-gold">
                {formatNumber(r.total_points, lang)}
              </div>
              <div className="text-[10px] text-muted-foreground">{t("points.pts")}</div>
            </div>
          </div>
        );
      })}

      {me && myIdx >= limit && (
        <div className="flex items-center gap-3 rounded-md border border-primary/40 bg-primary/5 p-2.5">
          <span className="w-4 text-center text-xs font-semibold tabular-nums text-muted-foreground">
            #{myIdx + 1}
          </span>
          <Avatar className="size-7">
            <AvatarImage src={me.avatar_url ?? undefined} />
            <AvatarFallback className="text-[10px]">{displayName(me).slice(0, 2)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1 truncate text-sm font-medium">
            {displayName(me)} <span className="ms-1 text-xs text-primary">({t("points.you")})</span>
          </div>
          <div className="text-sm font-bold tabular-nums text-gold">
            {formatNumber(me.total_points, lang)}
          </div>
        </div>
      )}
    </div>
  );
}
