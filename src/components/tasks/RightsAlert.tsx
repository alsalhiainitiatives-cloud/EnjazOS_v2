import { AlertTriangle } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export function RightsAlert({ count }: { count: number }) {
  const { t } = useI18n();
  if (count <= 0) return null;
  return (
    <div className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3">
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" />
      <div className="text-sm">
        <div className="font-semibold text-[color:oklch(0.40_0.12_70)]">{t("rights.alert_title")}</div>
        <p className="mt-0.5 text-[color:oklch(0.40_0.10_70)]">{t("rights.alert_body")}</p>
      </div>
    </div>
  );
}
