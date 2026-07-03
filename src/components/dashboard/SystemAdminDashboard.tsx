import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Users, ShieldAlert, Activity, Database, Bell, FolderTree, ListChecks, MessageSquare } from "lucide-react";
import { getSystemAdminMetrics } from "@/lib/dashboard.functions";
import { useI18n, formatNumber, formatDateTime, type DictKey } from "@/lib/i18n";
import { KpiCard } from "./widgets/KpiCard";
import { SectionCard } from "./widgets/SectionCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

export function SystemAdminDashboard() {
  const { t, lang } = useI18n();
  const { data, isLoading, error } = useQuery({
    queryKey: ["dash", "sysadmin"],
    queryFn: () => getSystemAdminMetrics(),
    refetchInterval: 30_000,
  });

  if (isLoading) return <DashSkeleton />;
  if (error || !data) return <div className="text-destructive">{t("common.error")}</div>;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label={t("dash.label.total_users")} value={formatNumber(data.users.total, lang)} icon={Users} tone="primary" />
        <KpiCard label={t("dash.label.active_30d")} value={formatNumber(data.users.active_30d, lang)} icon={Activity} tone="success" />
        <KpiCard label={t("dash.label.suspended")} value={formatNumber(data.users.suspended, lang)} icon={ShieldAlert} tone="destructive" />
        <KpiCard label={t("dash.label.unread_notif")} value={formatNumber(data.notifications.unread_total, lang)} icon={Bell} tone="gold" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard title={t("dash.section.users")} subtitle={t("dash.subtitle.system")}>
          <ul className="space-y-2 text-sm">
            {(["super_admin", "admin", "manager", "employee"] as const).map((r) => (
              <li key={r} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                <span className="capitalize text-muted-foreground">{r.replace("_", " ")}</span>
                <span className="font-semibold tabular-nums">{formatNumber(data.users.by_role[r] ?? 0, lang)}</span>
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard title={t("dash.section.security")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <KpiCard label={t("dash.label.pending_invites")} value={data.security.pending_invites} icon={ShieldAlert} tone="gold" />
            <KpiCard label={t("dash.label.declined_invites")} value={data.security.declined_invites} icon={ShieldAlert} tone="destructive" />
          </div>
        </SectionCard>

        <SectionCard title={t("dash.section.modules")}>
          <div className="grid grid-cols-2 gap-3">
            <KpiCard label={t("dash.label.tasks_total")} value={data.modules.tasks} icon={ListChecks} tone="info" />
            <KpiCard label={t("dash.label.departments_total")} value={data.modules.departments} icon={FolderTree} tone="primary" />
            <KpiCard label={t("dash.label.comments_total")} value={data.modules.comments} icon={MessageSquare} tone="info" />
            <KpiCard label={t("dash.label.evidence_total")} value={data.modules.evidence} icon={Database} tone="gold" />
          </div>
        </SectionCard>
      </div>

      <SectionCard
        title={t("dash.section.activity")}
        action={
          <Link to="/admin">
            <Button variant="outline" size="sm">{t("dash.quick.manage_users")}</Button>
          </Link>
        }
      >
        {data.recentActivity.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">{t("common.empty")}</div>
        ) : (
          <ul className="divide-y divide-border">
            {data.recentActivity.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <div className="font-medium">{t(`activity.${a.kind}` as DictKey) ?? a.kind}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {a.actor_name ?? "—"} · {a.task_title ?? ""}
                  </div>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDateTime(a.at, lang)}</span>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}

function DashSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
      </div>
      <Skeleton className="h-64" />
      <Skeleton className="h-64" />
    </div>
  );
}