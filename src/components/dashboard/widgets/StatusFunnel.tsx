import type { DepartmentDTO } from "@/lib/dashboard.functions";
import { useI18n, formatNumber, type DictKey } from "@/lib/i18n";

const items: Array<{ key: keyof DepartmentDTO["funnel"]; label: DictKey; color: string }> = [
  { key: "todo", label: "dash.to_do", color: "bg-muted" },
  { key: "in_progress", label: "dash.in_progress", color: "bg-info/60" },
  { key: "in_review", label: "dash.in_review", color: "bg-gold/60" },
  { key: "done", label: "dash.done", color: "bg-success/60" },
];

export function StatusFunnel({ data }: { data: DepartmentDTO["funnel"] }) {
  const { t, lang } = useI18n();
  const max = Math.max(1, ...Object.values(data));
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((it) => {
        const v = data[it.key];
        return (
          <div key={it.key} className="rounded-lg border border-border p-4">
            <div className="text-xs text-muted-foreground">{t(it.label)}</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">{formatNumber(v, lang)}</div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className={`h-full ${it.color}`} style={{ width: `${(v / max) * 100}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}