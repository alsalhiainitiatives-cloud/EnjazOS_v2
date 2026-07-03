import { useState, type ReactNode } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { type ReportKind } from "@/lib/reports-export";
import { toast } from "sonner";

export function ReportShell({
  kind,
  title,
  subtitle,
  onExportXlsx,
  onExportPdf,
  children,
}: {
  kind: ReportKind;
  title: string;
  subtitle?: string;
  onExportXlsx?: () => Promise<void> | void;
  onExportPdf?: () => Promise<void> | void;
  children: ReactNode;
}) {
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState<"pdf" | "xlsx" | null>(null);

  const orgName = lang === "ar" ? t("org.name") : t("org.name");

  const handlePdf = async () => {
    if (!onExportPdf) return;
    setBusy("pdf");
    try {
      await onExportPdf();
    } catch (e: any) {
      toast.error(e?.message ?? "PDF export failed");
    } finally {
      setBusy(null);
    }
  };

  const handleXlsx = async () => {
    if (!onExportXlsx) return;
    setBusy("xlsx");
    try {
      await onExportXlsx();
    } catch (e: any) {
      toast.error(e?.message ?? "Excel export failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{title}</h2>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="flex gap-2">
          {onExportPdf && (
            <Button variant="outline" size="sm" onClick={handlePdf} disabled={!!busy}>
              <Download className="size-4 me-1" />
              {busy === "pdf" ? t("reports.export.preparing") : t("reports.export.pdf")}
            </Button>
          )}
          {onExportXlsx && (
            <Button size="sm" onClick={handleXlsx} disabled={!!busy}>
              <FileSpreadsheet className="size-4 me-1" />
              {busy === "xlsx" ? t("reports.export.preparing") : t("reports.export.xlsx")}
            </Button>
          )}
        </div>
      </div>
      <div className="space-y-6 bg-background p-4 rounded-xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <div className="text-lg font-bold text-primary">{orgName}</div>
            <div className="text-xs text-muted-foreground">{title} — {new Date().toLocaleDateString(lang === "ar" ? "ar-SA" : "en-US")}</div>
          </div>
          <div className="text-xs text-muted-foreground">EnjazOS</div>
        </div>
        {children}
      </div>
    </div>
  );
}