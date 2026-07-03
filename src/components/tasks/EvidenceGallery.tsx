import { useState } from "react";
import { FileText, Image as ImageIcon, Link as LinkIcon, Download, Hash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n, relativeTime } from "@/lib/i18n";
import { displayName, initialsOf } from "@/lib/tasks";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getEvidenceSignedUrl, type ContributionWithUser } from "@/lib/contributions";

interface Props { contributions: ContributionWithUser[] }

export function EvidenceGallery({ contributions }: Props) {
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);

  const items = contributions.flatMap((c) =>
    (c.evidence ?? []).map((e) => ({ ev: e, contributor: c.contributor })),
  );

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground py-6 text-center">{t("evidence.empty")}</p>;
  }

  const open = async (path: string) => {
    setBusy(path);
    try {
      const url = await getEvidenceSignedUrl(path);
      window.open(url, "_blank", "noopener");
    } finally {
      setBusy(null);
    }
  };

  return (
    <ul className="space-y-2">
      {items.map(({ ev, contributor }) => {
        const isLink = !!ev.external_url;
        const Icon = isLink ? LinkIcon : ev.kind === "image" ? ImageIcon : FileText;
        return (
          <li key={ev.id} className="rounded-lg border border-border bg-card p-3">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary">
                <Icon className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate text-sm font-medium">
                    {ev.file_name || ev.external_url || "—"}
                  </div>
                  {isLink ? (
                    <a href={ev.external_url!} target="_blank" rel="noopener noreferrer"
                       className="text-xs text-primary hover:underline shrink-0">
                      {t("evidence.open_link")}
                    </a>
                  ) : ev.file_path ? (
                    <Button size="sm" variant="ghost" disabled={busy === ev.file_path}
                            onClick={() => open(ev.file_path!)}>
                      <Download className="size-3.5" /> {t("evidence.download")}
                    </Button>
                  ) : null}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Avatar className="size-4">
                      {contributor?.avatar_url && <AvatarImage src={contributor.avatar_url} />}
                      <AvatarFallback className="text-[8px]">{initialsOf(displayName(contributor, lang))}</AvatarFallback>
                    </Avatar>
                    {displayName(contributor, lang)}
                  </span>
                  <span>{t("evidence.uploaded_at")} · {relativeTime(ev.uploaded_at, lang)}</span>
                  {ev.sha256 && (
                    <span className="inline-flex items-center gap-1 font-mono" title={ev.sha256}>
                      <Hash className="size-3" />{ev.sha256.slice(0, 12)}…
                    </span>
                  )}
                  {typeof ev.size_bytes === "number" && (
                    <span>{Math.round(ev.size_bytes / 1024)} KB</span>
                  )}
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
