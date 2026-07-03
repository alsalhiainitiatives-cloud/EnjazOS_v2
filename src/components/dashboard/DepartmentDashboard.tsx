import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Clock, Activity, Users } from "lucide-react";
import { getDepartmentMetrics } from "@/lib/dashboard.functions";
import { useI18n, formatNumber, type DictKey } from "@/lib/i18n";
import { displayName } from "@/lib/tasks";
import { KpiCard } from "./widgets/KpiCard";
import { SectionCard } from "./widgets/SectionCard";
import { PointsLeaderboard } from "./widgets/PointsLeaderboard";
import { WorkloadChart } from "./widgets/WorkloadChart";
import { StatusFunnel } from "./widgets/StatusFunnel";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

export function DepartmentDashboard() {
  const { t, lang } = useI18n();
  const { data, isLoading, error } = useQuery({
    queryKey: ["dash", "department"],
    queryFn: () => getDepartmentMetrics({ data: {} }),
    refetchInterval: 30_000,
  });

  if (isLoading) return <DeptSkeleton />;
  if (error || !data) return <div className="text-destructive">{t("common.error")}</div>;
  if (!data.department) {
    return (
      <Alert>
        <AlertDescription>{t("dash.label.no_dept")}</AlertDescription>
      </Alert>
    );
  }

  const deptName = lang === "ar" ? data.department.name_ar : data.department.name_en;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold">{deptName}</h2>
        <span className="text-sm text-muted-foreground">{t("dash.subtitle.manager")}</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label={t("dash.label.success_rate")}
          value={data.kpis.success_rate}
          suffix="%"
          icon={TrendingUp}
          tone="success"
        />
        <KpiCard
          label={t("dash.label.on_time")}
          value={data.kpis.on_time_rate}
          suffix="%"
          icon={Clock}
          tone="gold"
        />
        <KpiCard
          label={t("dash.label.avg_progress")}
          value={data.kpis.avg_progress}
          suffix="%"
          icon={Activity}
          tone="info"
        />
        <KpiCard
          label={t("dash.active_tasks")}
          value={data.kpis.active_tasks}
          icon={Users}
          tone="primary"
        />
      </div>

      <SectionCard title={t("dash.section.funnel")}>
        <StatusFunnel data={data.funnel} />
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title={t("dash.section.workload")}>
          <WorkloadChart data={data.workload} />
        </SectionCard>

        <SectionCard title={t("dash.section.members")}>
          {data.members.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">
              {t("common.empty")}
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {data.members.map((m) => {
                const name =
                  displayName({ full_name_ar: m.name_ar, full_name_en: m.name_en }, lang) || "—";
                return (
                  <li
                    key={m.user_id}
                    className="grid grid-cols-[1fr_auto_auto] items-center gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0 truncate font-medium">{name}</div>
                    <span className="text-xs text-muted-foreground">
                      {t("dash.label.success_rate")}:{" "}
                      <span className="font-semibold tabular-nums">{m.completion_rate}%</span>
                    </span>
                    <span
                      className={cn(
                        "rounded-md px-2 py-0.5 text-xs font-medium",
                        m.on_time_rate >= 80
                          ? "bg-success/10 text-success"
                          : m.on_time_rate >= 50
                            ? "bg-gold/15 text-[color:oklch(0.52_0.10_80)]"
                            : "bg-destructive/10 text-destructive",
                      )}
                    >
                      {t("dash.label.on_time")}: {m.on_time_rate}%
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard title={t("dash.section.points")}>
        <PointsLeaderboard departmentId={data.department?.id ?? null} limit={5} />
      </SectionCard>
    </div>
  );
}

function DeptSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-40" />
      <Skeleton className="h-72" />
    </div>
  );
}
