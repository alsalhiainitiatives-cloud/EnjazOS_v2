import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Award, Hourglass, Eye, Target } from "lucide-react";
import { useI18n, formatNumber } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/contributions")({
  head: () => ({ meta: [{ title: "رصيد مساهماتي — إنجاز" }] }),
  component: ContributionsPage,
});

interface LedgerRow {
  user_id: string;
  year: number;
  tasks_owned: number;
  tasks_owned_done: number;
  tasks_contributed: number;
  total_hours: number;
  hidden_contributions: number;
  score: number;
}

function ContributionsPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: ["my-ledger", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contribution_ledger")
        .select("*")
        .eq("user_id", user!.id)
        .order("year", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as LedgerRow[];
    },
    enabled: !!user,
  });

  const current = data?.[0];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">{t("ledger.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("ledger.subtitle")}</p>
      </header>

      {isLoading ? (
        <div className="surface-card py-16 text-center text-sm text-muted-foreground">{t("common.loading")}</div>
      ) : !current ? (
        <div className="surface-card py-16 text-center text-sm text-muted-foreground">{t("common.empty")}</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard icon={<Target className="size-5" />} label={t("ledger.tasks_owned")} value={current.tasks_owned} sub={`${current.tasks_owned_done} ${t("ledger.tasks_owned_done")}`} />
            <StatCard icon={<Award className="size-5" />} label={t("ledger.tasks_contributed")} value={current.tasks_contributed} />
            <StatCard icon={<Hourglass className="size-5" />} label={t("ledger.total_hours")} value={Math.round(Number(current.total_hours) * 10) / 10} />
            <StatCard icon={<Eye className="size-5" />} label={t("ledger.hidden")} value={current.hidden_contributions} sub={t("ledger.hidden_desc")} highlight />
          </div>

          <div className="surface-card p-6">
            <div className="flex items-end justify-between">
              <div>
                <div className="text-xs uppercase tracking-wide text-muted-foreground">{t("ledger.score")}</div>
                <div className="mt-1 text-4xl font-bold text-primary tabular-nums">{formatNumber(current.score, lang)}</div>
              </div>
              <div className="text-xs text-muted-foreground">{t("ledger.year")} {current.year}</div>
            </div>
          </div>

          {(data ?? []).length > 1 && (
            <div className="surface-card overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 text-start font-medium">{t("ledger.year")}</th>
                    <th className="px-4 py-2 text-start font-medium">{t("ledger.tasks_owned")}</th>
                    <th className="px-4 py-2 text-start font-medium">{t("ledger.tasks_contributed")}</th>
                    <th className="px-4 py-2 text-start font-medium">{t("ledger.total_hours")}</th>
                    <th className="px-4 py-2 text-start font-medium">{t("ledger.hidden")}</th>
                    <th className="px-4 py-2 text-start font-medium">{t("ledger.score")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data!.map((r) => (
                    <tr key={r.year} className="border-t border-border">
                      <td className="px-4 py-2 font-medium">{r.year}</td>
                      <td className="px-4 py-2">{r.tasks_owned}</td>
                      <td className="px-4 py-2">{r.tasks_contributed}</td>
                      <td className="px-4 py-2">{Math.round(Number(r.total_hours) * 10) / 10}</td>
                      <td className="px-4 py-2">{r.hidden_contributions}</td>
                      <td className="px-4 py-2 font-semibold tabular-nums">{r.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, sub, highlight }: { icon: React.ReactNode; label: string; value: number | string; sub?: string; highlight?: boolean }) {
  return (
    <div className={`surface-card p-5 ${highlight ? "ring-1 ring-gold/40" : ""}`}>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className={`flex size-8 items-center justify-center rounded-lg ${highlight ? "bg-gold/15 text-[color:oklch(0.50_0.10_80)]" : "bg-primary-soft text-primary"}`}>
          {icon}
        </span>
        {label}
      </div>
      <div className="mt-3 text-3xl font-bold tabular-nums">{value}</div>
      {sub && <div className="mt-1 text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}
