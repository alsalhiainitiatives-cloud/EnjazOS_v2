import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ExecutiveDTO } from "@/lib/dashboard.functions";
import { useI18n } from "@/lib/i18n";

export function DepartmentMatrix({ data }: { data: ExecutiveDTO["departments"] }) {
  const { lang, t } = useI18n();
  const chartData = data.map((d) => ({
    name: (lang === "ar" ? d.name_ar : d.name_en) ?? "",
    [t("dash.completed")]: d.done,
    [t("dash.in_progress")]: d.in_progress,
    [t("dash.delayed")]: d.delayed,
  }));
  if (chartData.length === 0) {
    return <div className="py-10 text-center text-sm text-muted-foreground">{t("common.empty")}</div>;
  }
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: -8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--border))",
              borderRadius: 8,
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey={t("dash.completed")} fill="oklch(0.65 0.13 160)" radius={[4, 4, 0, 0]} />
          <Bar dataKey={t("dash.in_progress")} fill="oklch(0.62 0.13 240)" radius={[4, 4, 0, 0]} />
          <Bar dataKey={t("dash.delayed")} fill="oklch(0.62 0.20 25)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}