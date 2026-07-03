import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { TrendingUp, Target, HeartHandshake, Award, CalendarClock } from "lucide-react";
import { getEmployeeMetrics } from "@/lib/dashboard.functions";
import { useI18n, formatNumber, formatDate } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { KpiCard } from "./widgets/KpiCard";
import { SectionCard } from "./widgets/SectionCard";
import { PerformanceTrend } from "./widgets/PerformanceTrend";
import { TaskTimeline } from "./widgets/TaskTimeline";
import { PointsLeaderboard } from "./widgets/PointsLeaderboard";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, PriorityBadge } from "@/components/tasks/TaskBadge";
import { Button } from "@/components/ui/button";

export function EmployeeDashboard() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const name = (lang === "ar" ? profile?.full_name_ar : profile?.full_name_en) ?? "";

  const { data, isLoading, error } = useQuery({
    queryKey: ["dash", "employee"],
    queryFn: () => getEmployeeMetrics(),
    refetchInterval: 30_000,
  });

  if (isLoading) return <EmpSkeleton />;
  if (error || !data) return <div className="text-destructive">{t("common.error")}</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t("dash.welcome")}
          {name ? `، ${name}` : ""}
        </h1>
        <p className="mt-1.5 text-muted-foreground">{t("dash.subtitle.employee")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label={t("dash.label.month")}
          value={data.scorecard.month_pct}
          suffix="%"
          icon={TrendingUp}
          tone="success"
        />
        <KpiCard
          label={t("dash.label.quarter")}
          value={data.scorecard.quarter_pct}
          suffix="%"
          icon={TrendingUp}
          tone="info"
        />
        <KpiCard
          label={t("dash.label.year")}
          value={data.scorecard.year_pct}
          suffix="%"
          icon={TrendingUp}
          tone="gold"
        />
        <KpiCard
          label={t("dash.label.share_pct")}
          value={data.contribution.share_pct}
          suffix="%"
          icon={HeartHandshake}
          tone="primary"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard title={t("dash.section.scorecard")} className="lg:col-span-2">
          <PerformanceTrend data={data.scorecard.trend} />
        </SectionCard>

        <SectionCard title={t("dash.section.impact")}>
          <div className="space-y-3">
            <div className="rounded-md border border-border p-3">
              <div className="text-xs text-muted-foreground">{t("dash.label.rank")}</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums">
                  {data.contribution.rank_in_dept ? `#${data.contribution.rank_in_dept}` : "—"}
                </span>
                {data.contribution.dept_size > 0 && (
                  <span className="text-xs text-muted-foreground">
                    / {formatNumber(data.contribution.dept_size, lang)}
                  </span>
                )}
                <Award className="ms-auto size-5 text-gold" />
              </div>
            </div>
            <div className="rounded-md border border-border p-3">
              <div className="text-xs text-muted-foreground">{t("dash.label.contributions")}</div>
              <div className="mt-1 text-3xl font-bold tabular-nums">
                {formatNumber(data.contribution.contributions_count, lang)}
              </div>
            </div>
            {data.focus.next_deadline && (
              <div className="rounded-md border border-gold/30 bg-gold/5 p-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <CalendarClock className="size-3.5" /> {t("dash.label.next_deadline")}
                </div>
                <div className="mt-1 text-sm font-semibold">
                  {formatDate(data.focus.next_deadline, lang)}
                </div>
              </div>
            )}
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title={t("dash.section.timeline")}
        action={
          <Link to="/tasks">
            <Button variant="outline" size="sm">
              {t("dash.view_all")}
            </Button>
          </Link>
        }
      >
        <TaskTimeline timeline={data.timeline} />
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title={t("dash.focus.today")}>
          <FocusList items={data.focus.today} />
        </SectionCard>
        <SectionCard title={t("dash.focus.week")}>
          <FocusList items={data.focus.week} />
        </SectionCard>
      </div>

      <SectionCard title={t("dash.section.points")}>
        <PointsLeaderboard departmentId={profile?.department_id ?? null} limit={5} />
      </SectionCard>
    </div>
  );
}

function FocusList({
  items,
}: {
  items: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    due_date: string | null;
  }>;
}) {
  const { t, lang } = useI18n();
  if (items.length === 0) {
    return (
      <div className="py-6 text-center text-sm text-muted-foreground">{t("dash.focus.none")}</div>
    );
  }
  return (
    <ul className="divide-y divide-border">
      {items.map((tk) => (
        <li key={tk.id} className="flex items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <div className="truncate font-medium">{tk.title}</div>
            {tk.due_date && (
              <div className="text-xs text-muted-foreground">{formatDate(tk.due_date, lang)}</div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <PriorityBadge priority={tk.priority as any} />
            <StatusBadge status={tk.status as any} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function EmpSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-12 w-72" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
