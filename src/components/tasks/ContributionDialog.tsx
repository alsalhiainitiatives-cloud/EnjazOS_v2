import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Paperclip, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { logContribution } from "@/lib/contributions";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  taskId: string;
  defaultKind?: "self_logged" | "requested" | "assigned";
}

export function ContributionDialog({ open, onOpenChange, taskId, defaultKind }: Props) {
  const { t } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [note, setNote] = useState("");
  const [hours, setHours] = useState<string>("");
  const [startedAt, setStartedAt] = useState<string>("");
  const [endedAt, setEndedAt] = useState<string>("");
  const [files, setFiles] = useState<File[]>([]);
  const [links, setLinks] = useState<string>("");

  const reset = () => {
    setNote(""); setHours(""); setStartedAt(""); setEndedAt(""); setFiles([]); setLinks("");
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("not signed in");
      await logContribution({
        taskId,
        contributorId: user.id,
        note: note.trim(),
        hoursSpent: hours ? Number(hours) : null,
        startedAt: startedAt ? new Date(startedAt).toISOString() : null,
        endedAt: endedAt ? new Date(endedAt).toISOString() : null,
        kind: defaultKind ?? "self_logged",
        files,
        externalLinks: links.split("\n").map((l) => l.trim()).filter(Boolean),
      });
    },
    onSuccess: () => {
      toast.success(t("contrib.saved"));
      qc.invalidateQueries({ queryKey: ["task-contributions", taskId] });
      qc.invalidateQueries({ queryKey: ["task-activity", taskId] });
      reset();
      onOpenChange(false);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("contrib.log_new")}</DialogTitle>
          <DialogDescription>{t("contrib.log_desc")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("contrib.note")} <span className="text-destructive">*</span></Label>
            <Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("contrib.note_ph")} />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>{t("contrib.hours")}</Label>
              <Input type="number" min="0" step="0.25" value={hours} onChange={(e) => setHours(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("contrib.started_at")}</Label>
              <Input type="datetime-local" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>{t("contrib.ended_at")}</Label>
              <Input type="datetime-local" value={endedAt} onChange={(e) => setEndedAt(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-2"><Paperclip className="size-4" />{t("contrib.evidence_files")}</Label>
            <Input
              type="file"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
            {files.length > 0 && (
              <ul className="space-y-1 text-xs text-muted-foreground">
                {files.map((f, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 rounded bg-muted/60 px-2 py-1">
                    <span className="truncate">{f.name} <span className="opacity-60">({Math.round(f.size / 1024)} KB)</span></span>
                    <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label="remove">
                      <X className="size-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>{t("contrib.external_links")}</Label>
            <Textarea rows={2} value={links} onChange={(e) => setLinks(e.target.value)} placeholder="https://..." />
          </div>

          <p className="rounded-md border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-[color:oklch(0.40_0.10_70)]">
            {t("contrib.immutable_notice")}
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button onClick={() => save.mutate()} disabled={!note.trim() || save.isPending}>
            {save.isPending ? t("common.saving") : t("contrib.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
