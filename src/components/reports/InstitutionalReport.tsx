import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis, Cell, PieChart, Pie,
} from "recharts";
import { CheckCircle2, Clock, ListTodo, TrendingUp, AlertTriangle, Timer, Award } from "lucide-react";
import { KpiCard } from "@/components/dashboard/widgets/KpiCard";
import { ReportFilters, defaultFilters, type FiltersState } from "./ReportFilters";
import { ReportShell } from "./ReportShell";
import { useI18n } from "@/lib/i18n";
import { getInstitutionalReport } from "@/lib/reports.functions";
import { exportInstitutionalXlsx, exportInstitutionalPdf } from "@/lib/reports-export";
import { useAuth } from "@/lib/auth-context";

const STATUS_COLORS: Record<string, string> = {
  done: "#10b981",
  in_progress: "#0E5A4D",
  in_review: "#B8860B",
  pending: "#94a3b8",
  blocked: "#ef4444",
  draft: "#cbd5e1",
  cancelled: "#64748b",
};

export function InstitutionalReport() {
  const { t, lang } = useI18n();
  const { profile } = useAuth();
  const [filters, setFilters] = useState<FiltersState>(defaultFilters());
  const [applied, setApplied] = useState<FiltersState>(filters);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["reports", "institutional", applied],
    queryFn: () => getInstitutionalReport({ data: applied }),
  });

  const funnelData = useMemo(
    () => (data ? Object.entries(data.funnel).map(([status, value]) => ({ status, value })) : []),
    [data],
  );
  const deptName = (d: { name_ar: string; name_en: string }) => (lang === "ar" ? d.name_ar : d.name_en);
  const personName = (p: { name_ar: string | null; name_en: string | null }) =>
    (lang === "ar" ? p.name_ar : p.name_en) ?? p.name_en ?? p.name_ar ?? "—";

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
        kind="institutional"
        title={t("reports.tab.institutional")}
        subtitle={`${applied.from} → ${applied.to}`}
        onExportXlsx={data ? () => exportInstitutionalXlsx(data, {
          kind: "institutional",
          title: t("reports.tab.institutional"),
          lang,
          orgName: t("org.name"),
          generatedBy: (lang === "ar" ? profile?.full_name_ar : profile?.full_name_en) ?? profile?.email,
        }) : undefined}
        onExportPdf={data ? () => exportInstitutionalPdf(data, {
          kind: "institutional",
          title: t("reports.tab.institutional"),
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
              <KpiCard label={t("reports.section.contributors")} value={data.topContributors.length} icon={Award} tone="gold" />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold">{t("reports.section.depts")}</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.departments.slice(0, 8).map((d) => ({ name: deptName(d), done: d.done, in_progress: d.in_progress, overdue: d.overdue }))}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                      <XAxis dataKey="name" fontSize={11} interval={0} angle={-15} textAnchor="end" height={50} />
                      <YAxis fontSize={11} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="done" stackId="a" fill="#10b981" name={t("reports.kpi.done")} />
                      <Bar dataKey="in_progress" stackId="a" fill="#0E5A4D" name={t("reports.kpi.in_progress")} />
                      <Bar dataKey="overdue" stackId="a" fill="#ef4444" name={t("reports.kpi.overdue")} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold">{t("reports.section.funnel")}</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={funnelData} dataKey="value" nameKey="status" innerRadius={50} outerRadius={90} paddingAngle={2}>
                        {funnelData.map((s) => <Cell key={s.status} fill={STATUS_COLORS[s.status] ?? "#94a3b8"} />)}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>

            <section className="surface-card p-4">
              <h3 className="mb-3 text-sm font-semibold">{t("reports.section.timeline")}</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.timeline}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="date" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="created" stroke="#0E5A4D" name={t("reports.col.created")} />
                    <Line type="monotone" dataKey="completed" stroke="#B8860B" name={t("reports.kpi.done")} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="surface-card p-4">
              <h3 className="mb-3 text-sm font-semibold">{t("reports.section.contributors")}</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="py-2 text-start">{t("reports.col.employee")}</th>
                      <th className="py-2 text-end">{t("reports.col.contributions")}</th>
                      <th className="py-2 text-end">{t("reports.col.approvals")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topContributors.map((c) => (
                      <tr key={c.user_id} className="border-b border-border/40">
                        <td className="py-2">{personName(c)}</td>
                        <td className="py-2 text-end tabular-nums">{c.contributions}</td>
                        <td className="py-2 text-end tabular-nums">{c.approved_tasks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </ReportShell>
    </div>
  );
}