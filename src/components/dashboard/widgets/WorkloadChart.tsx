import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DepartmentDTO } from "@/lib/dashboard.functions";
import { useI18n, type DictKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const levelClass: Record<DepartmentDTO["workload"][number]["load_level"], string> = {
  over: "bg-destructive/15 text-destructive border-destructive/30",
  balanced: "bg-success/15 text-success border-success/30",
  under: "bg-warning/15 text-[color:oklch(0.45_0.12_70)] border-warning/30",
};
const levelFill: Record<DepartmentDTO["workload"][number]["load_level"], string> = {
  over: "oklch(0.62 0.20 25)",
  balanced: "oklch(0.65 0.13 160)",
  under: "oklch(0.78 0.12 80)",
};

export function WorkloadChart({ data }: { data: DepartmentDTO["workload"] }) {
  const { lang, t } = useI18n();
  if (data.length === 0) {
    return <div className="py-10 text-center text-sm text-muted-foreground">{t("common.empty")}</div>;
  }
  const chartData = data.map((d) => ({
    name: (lang === "ar" ? d.name_ar : d.name_en) ?? "",
    active: d.active,
    level: d.load_level,
  }));
  return (
    <div className="space-y-4">
      <div className="h-64 w-full">
        <ResponsiveContainer>
          <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
            <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
            <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 11 }} />
            <Tooltip
              contentStyle={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Bar dataKey="active" radius={[0, 4, 4, 0]}>
              {chartData.map((d, i) => (
                <Cell key={i} fill={levelFill[d.level as keyof typeof levelFill]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {(["over", "balanced", "under"] as const).map((k) => (
          <span key={k} className={cn("rounded-md border px-2 py-1 font-medium", levelClass[k])}>
            {t(`dash.load.${k}` as DictKey)} · {data.filter((d) => d.load_level === k).length}
          </span>
        ))}
      </div>
    </div>
  );
}