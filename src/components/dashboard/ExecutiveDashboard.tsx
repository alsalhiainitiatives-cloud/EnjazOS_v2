import { useQuery } from "@tanstack/react-query";
import { TrendingUp, Users, Sparkles, AlertTriangle, Award, HeartHandshake } from "lucide-react";
import { getExecutiveMetrics } from "@/lib/dashboard.functions";
import { useI18n, formatNumber, type DictKey } from "@/lib/i18n";
import { displayName, initialsOf } from "@/lib/tasks";
import { KpiCard } from "./widgets/KpiCard";
import { SectionCard } from "./widgets/SectionCard";
import { DepartmentMatrix } from "./widgets/DepartmentMatrix";
import { Skeleton } from "@/components/ui/skeleton";

export function ExecutiveDashboard() {
  const { t, lang } = useI18n();
  const { data, isLoading, error } = useQuery({
    queryKey: ["dash", "executive"],
    queryFn: () => getExecutiveMetrics(),
    refetchInterval: 30_000,
  });

  if (isLoading) return <ExecSkeleton />;
  if (error || !data) return <div className="text-destructive">{t("common.error")}</div>;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label={t("dash.label.perf_index")}
          value={data.perfIndex.current_pct}
          suffix="%"
          icon={TrendingUp}
          tone="primary"
          delta={data.perfIndex.delta}
        />
        <KpiCard label={t("dash.label.productivity")} value={data.workforce.productivity_pct} suffix="%" icon={Sparkles} tone="gold" />
        <KpiCard label={t("dash.label.headcount")} value={data.workforce.headcount} icon={Users} tone="info" />
        <KpiCard label={t("dash.label.delayed_projects")} value={data.projects.delayed} icon={AlertTriangle} tone="destructive" />
      </div>

      <SectionCard title={t("dash.section.dept_matrix")}>
        <DepartmentMatrix data={data.departments} />
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title={t("dash.section.projects")}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                { k: "active", label: "dash.label.active_projects", tone: "info" as const },
                { k: "completed", label: "dash.label.completed_projects", tone: "success" as const },
                { k: "delayed", label: "dash.label.delayed_projects", tone: "destructive" as const },
                { k: "draft", label: "dash.label.draft_projects", tone: "gold" as const },
              ]
            ).map((p) => (
              <KpiCard
                key={p.k}
                label={t(p.label as DictKey)}
                value={formatNumber((data.projects as any)[p.k], lang)}
                icon={Sparkles}
                tone={p.tone}
              />
            ))}
          </div>
        </SectionCard>

        <SectionCard title={t("dash.section.workforce")} subtitle={t("dash.label.productivity")}>
          {data.workforce.top_performers.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">{t("common.empty")}</div>
          ) : (
            <ul className="space-y-2">
              {data.workforce.top_performers.map((p, i) => {
                const name = displayName({ full_name_ar: p.name_ar, full_name_en: p.name_en }, lang) || "—";
                return (
                  <li key={p.user_id} className="flex items-center gap-3 rounded-md border border-border p-3">
                    <div className="flex size-9 items-center justify-center rounded-full bg-gold/15 text-sm font-bold text-[color:oklch(0.52_0.10_80)]">
                      {i + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{name}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.done}/{p.total} · {p.rate}%
                      </div>
                    </div>
                    <Award className="size-4 text-gold" />
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title={t("dash.section.hidden")} subtitle={t("dash.label.support")}>
          {data.hiddenContributions.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">{t("common.empty")}</div>
          ) : (
            <ul className="space-y-2">
              {data.hiddenContributions.map((h) => {
                const name = displayName({ full_name_ar: h.name_ar, full_name_en: h.name_en }, lang) || "—";
                return (
                  <li key={h.user_id} className="flex items-center gap-3 rounded-md border border-border p-3">
                    <div className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {initialsOf(name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{name}</div>
                      <div className="text-xs text-muted-foreground">
                        {t("dash.label.support")}: {h.support_count} · {t("dash.label.contributions")}: {h.contributions}
                      </div>
                    </div>
                    <HeartHandshake className="size-4 text-primary" />
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <SectionCard title={t("dash.section.bottlenecks")}>
          {data.bottlenecks.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">{t("common.empty")}</div>
          ) : (
            <ul className="space-y-2">
              {data.bottlenecks.map((b) => (
                <li key={b.task_id} className="rounded-md border border-destructive/30 bg-destructive/5 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{b.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {(lang === "ar" ? b.dept_name_ar : b.dept_name_en) ?? ""} · {b.owner_name ?? "—"}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-destructive/15 px-2 py-0.5 text-xs font-semibold text-destructive">
                      {b.days_overdue} {t("dash.label.days_overdue")}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

function ExecSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
      </div>
      <Skeleton className="h-80" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}