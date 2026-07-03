import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CheckCircle2, Clock, ListTodo, TrendingUp, AlertTriangle, Timer, Award } from "lucide-react";
import { KpiCard } from "@/components/dashboard/widgets/KpiCard";
import { ReportFilters, defaultFilters, type FiltersState } from "./ReportFilters";
import { ReportShell } from "./ReportShell";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { getEmployeeReport } from "@/lib/reports.functions";
import { exportEmployeeXlsx, exportEmployeePdf } from "@/lib/reports-export";

export function EmployeeReport() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const [filters, setFilters] = useState<FiltersState>(defaultFilters());
  const [applied, setApplied] = useState<FiltersState>(filters);

  const canFetch = !!applied.employeeId;
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["reports", "employee", applied],
    queryFn: () => getEmployeeReport({ data: applied }),
    enabled: canFetch,
  });

  const empLabel = data?.employee
    ? (lang === "ar" ? data.employee.name_ar : data.employee.name_en) ?? "—"
    : "—";

  return (
    <div className="space-y-4">
      <ReportFilters
        value={filters}
        onChange={setFilters}
        onApply={() => setApplied(filters)}
        showDepartment
        showEmployee
        isApplying={isFetching}
      />
      <ReportShell
        kind="employee"
        title={`${t("reports.tab.employee")} — ${empLabel}`}
        subtitle={`${applied.from} → ${applied.to}`}
        onExportXlsx={data ? () => exportEmployeeXlsx(data, {
          kind: "employee",
          title: `${t("reports.tab.employee")} — ${empLabel}`,
          lang,
          orgName: t("org.name"),
          generatedBy: (lang === "ar" ? profile?.full_name_ar : profile?.full_name_en) ?? profile?.email,
        }) : undefined}
        onExportPdf={data ? () => exportEmployeePdf(data, {
          kind: "employee",
          title: `${t("reports.tab.employee")} — ${empLabel}`,
          subtitle: `${applied.from} → ${applied.to}`,
          lang,
          orgName: t("org.name"),
          generatedBy: (lang === "ar" ? profile?.full_name_ar : profile?.full_name_en) ?? profile?.email,
        }) : undefined}
      >
        {!canFetch ? (
          <p className="text-sm text-muted-foreground">{t("reports.empty.no_employee")}</p>
        ) : isLoading || !data ? (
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
              <KpiCard label={t("reports.quality.approved")} value={data.quality.approved} icon={Award} tone="gold" />
            </div>

            <section className="surface-card p-4">
              <h3 className="mb-3 text-sm font-semibold">{t("reports.section.productivity")}</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.productivity}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="month" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="created" fill="#0E5A4D" name={t("reports.col.created")} />
                    <Bar dataKey="completed" fill="#B8860B" name={t("reports.col.done")} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="surface-card p-4">
              <h3 className="mb-3 text-sm font-semibold">{t("reports.section.tasks")}</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-2 text-start">{t("reports.col.title")}</th>
                      <th className="py-2 text-start">{t("reports.col.status")}</th>
                      <th className="py-2 text-start">{t("reports.col.priority")}</th>
                      <th className="py-2 text-start">{t("reports.col.due")}</th>
                      <th className="py-2 text-start">{t("reports.col.completed_at")}</th>
                      <th className="py-2 text-center">{t("reports.col.on_time")}</th>
                      <th className="py-2 text-end">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.tasks.map((t2) => (
                      <tr key={t2.id} className="border-b border-border/40">
                        <td className="py-2">{t2.title}</td>
                        <td className="py-2">{t2.status}</td>
                        <td className="py-2">{t2.priority}</td>
                        <td className="py-2">{t2.due_date?.slice(0, 10) ?? "—"}</td>
                        <td className="py-2">{t2.completed_at?.slice(0, 16).replace("T", " ") ?? "—"}</td>
                        <td className="py-2 text-center">{t2.on_time == null ? "—" : t2.on_time ? "✓" : "✗"}</td>
                        <td className="py-2 text-end tabular-nums">{t2.progress}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="surface-card p-4">
              <h3 className="mb-3 text-sm font-semibold">{t("reports.section.quality")}</h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <KpiCard label={t("reports.quality.approved")} value={data.quality.approved} icon={CheckCircle2} tone="success" />
                <KpiCard label={t("reports.quality.rejected")} value={data.quality.rejected} icon={AlertTriangle} tone="destructive" />
                <KpiCard label={t("reports.quality.needs_review")} value={data.quality.needs_review} icon={Clock} tone="info" />
                <KpiCard label={t("reports.quality.collab_tasks")} value={data.peer_support.collaborator_tasks} icon={Award} tone="gold" />
              </div>
            </section>
          </>
        )}
      </ReportShell>
    </div>
  );
}