import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCircle2, Clock, ListTodo, TrendingUp, AlertTriangle, Timer, UsersRound } from "lucide-react";
import { KpiCard } from "@/components/dashboard/widgets/KpiCard";
import { ReportFilters, defaultFilters, type FiltersState } from "./ReportFilters";
import { ReportShell } from "./ReportShell";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { getDepartmentReport } from "@/lib/reports.functions";
import { exportDepartmentXlsx, exportDepartmentPdf } from "@/lib/reports-export";

export function DepartmentReport() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const [filters, setFilters] = useState<FiltersState>(defaultFilters());
  const [applied, setApplied] = useState<FiltersState>(filters);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["reports", "department", applied],
    queryFn: () => getDepartmentReport({ data: applied }),
  });

  const personName = (p: { name_ar: string | null; name_en: string | null }) =>
    (lang === "ar" ? p.name_ar : p.name_en) ?? p.name_en ?? p.name_ar ?? "—";

  const deptLabel = data?.department ? (lang === "ar" ? data.department.name_ar : data.department.name_en) : t("reports.empty.no_dept");

  return (
    <div className="space-y-4">
      <ReportFilters
        value={filters}
        onChange={setFilters}
        onApply={() => setApplied(filters)}
        showDepartment
        isApplying={isFetching}
      />
      <ReportShell
        kind="department"
        title={`${t("reports.tab.department")} — ${deptLabel}`}
        subtitle={`${applied.from} → ${applied.to}`}
        onExportXlsx={data ? () => exportDepartmentXlsx(data, {
          kind: "department",
          title: `${t("reports.tab.department")} — ${deptLabel}`,
          lang,
          orgName: t("org.name"),
          generatedBy: (lang === "ar" ? profile?.full_name_ar : profile?.full_name_en) ?? profile?.email,
        }) : undefined}
        onExportPdf={data ? () => exportDepartmentPdf(data, {
          kind: "department",
          title: `${t("reports.tab.department")} — ${deptLabel}`,
          subtitle: `${applied.from} → ${applied.to}`,
          lang,
          orgName: t("org.name"),
          generatedBy: (lang === "ar" ? profile?.full_name_ar : profile?.full_name_en) ?? profile?.email,
        }) : undefined}
      >
        {isLoading || !data ? (
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <KpiCard label={t("reports.kpi.total")} value={data.kpis.total} icon={ListTodo} tone="primary" />
              <KpiCard label={t("reports.kpi.done")} value={data.kpis.done} icon={CheckCircle2} tone="success" />
              <KpiCard label={t("reports.kpi.in_progress")} value={data.kpis.in_progress} icon={Clock} tone="info" />
              <KpiCard label={t("reports.kpi.overdue")} value={data.kpis.overdue} icon={AlertTriangle} tone="destructive" />
              <KpiCard label={t("reports.kpi.completion")} value={data.kpis.completion_rate} suffix="%" icon={TrendingUp} tone="gold" />
              <KpiCard label={t("reports.kpi.on_time")} value={data.kpis.on_time_rate} suffix="%" icon={CheckCircle2} tone="success" />
              <KpiCard label={t("reports.kpi.cycle")} value={data.kpis.avg_cycle_days} icon={Timer} tone="info" />
              <KpiCard label={t("reports.section.collab")} value={data.collaboration.accepted} icon={UsersRound} tone="gold" />
            </div>

            <section className="surface-card p-4">
              <h3 className="mb-3 text-sm font-semibold">{t("reports.section.leaderboard")}</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.leaderboard.slice(0, 10).map((m) => ({ name: personName(m), done: m.done, total: m.total }))}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="name" fontSize={11} interval={0} angle={-20} textAnchor="end" height={60} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="total" fill="#94a3b8" name={t("reports.col.total")} />
                    <Bar dataKey="done" fill="#10b981" name={t("reports.col.done")} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-2 text-start">{t("reports.col.employee")}</th>
                      <th className="py-2 text-end">{t("reports.col.total")}</th>
                      <th className="py-2 text-end">{t("reports.col.done")}</th>
                      <th className="py-2 text-end">{t("reports.col.on_time")} %</th>
                      <th className="py-2 text-end">{t("reports.col.share_pct")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.leaderboard.map((m) => (
                      <tr key={m.user_id} className="border-b border-border/40">
                        <td className="py-2">{personName(m)}</td>
                        <td className="py-2 text-end tabular-nums">{m.total}</td>
                        <td className="py-2 text-end tabular-nums">{m.done}</td>
                        <td className="py-2 text-end tabular-nums">{m.on_time_rate}</td>
                        <td className="py-2 text-end tabular-nums">{m.contribution_pct}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="surface-card p-4">
              <h3 className="mb-3 text-sm font-semibold">{t("reports.section.bottlenecks")}</h3>
              {data.bottlenecks.length === 0 ? (
                <p className="text-sm text-muted-foreground">—</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr className="border-b border-border">
                        <th className="py-2 text-start">{t("reports.col.title")}</th>
                        <th className="py-2 text-start">{t("reports.col.status")}</th>
                        <th className="py-2 text-start">{t("reports.col.priority")}</th>
                        <th className="py-2 text-end">{t("reports.col.days_open")}</th>
                        <th className="py-2 text-start">{t("reports.col.owner")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.bottlenecks.map((b) => (
                        <tr key={b.task_id} className="border-b border-border/40">
                          <td className="py-2">{b.title}</td>
                          <td className="py-2">{b.status}</td>
                          <td className="py-2">{b.priority}</td>
                          <td className="py-2 text-end tabular-nums">{b.days_in_progress}</td>
                          <td className="py-2">{b.owner_name ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="surface-card p-4">
              <h3 className="mb-3 text-sm font-semibold">{t("reports.section.collab")}</h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <KpiCard label={t("reports.collab.sent")} value={data.collaboration.sent} icon={UsersRound} tone="info" />
                <KpiCard label={t("reports.collab.received")} value={data.collaboration.received} icon={UsersRound} tone="primary" />
                <KpiCard label={t("reports.collab.accepted")} value={data.collaboration.accepted} icon={CheckCircle2} tone="success" />
                <KpiCard label={t("reports.collab.declined")} value={data.collaboration.declined} icon={AlertTriangle} tone="destructive" />
              </div>
            </section>
          </>
        )}
      </ReportShell>
    </div>
  );
}