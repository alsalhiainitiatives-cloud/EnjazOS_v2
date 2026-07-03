import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Paperclip, X, HandHelping } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { createClaim } from "@/lib/claims";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  taskId: string;
  taskTitle: string;
}

export function ClaimContributionDialog({ open, onOpenChange, taskId, taskTitle }: Props) {
  const { t } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [roleNote, setRoleNote] = useState("");
  const [sharePct, setSharePct] = useState<number>(10);
  const [files, setFiles] = useState<File[]>([]);

  const submit = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      const pct = Number(sharePct);
      if (!Number.isFinite(pct) || pct <= 0 || pct > 100) throw new Error(t("claim.error_share"));
      if (!roleNote.trim()) throw new Error(t("claim.role_note"));
      await createClaim({
        taskId,
        claimantId: user.id,
        roleNote,
        proposedSharePct: pct,
        files,
      });
    },
    onSuccess: () => {
      toast.success(t("claim.submitted"));
      qc.invalidateQueries({ queryKey: ["claims-to-review"] });
      qc.invalidateQueries({ queryKey: ["my-claims"] });
      qc.invalidateQueries({ queryKey: ["task-claims", taskId] });
      setRoleNote(""); setSharePct(10); setFiles([]);
      onOpenChange(false);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HandHelping className="size-5 text-primary" />
            {t("claim.title")}
          </DialogTitle>
          <DialogDescription>{t("claim.desc")}</DialogDescription>
        </DialogHeader>

        <div className="rounded-md bg-muted/50 px-3 py-2 text-sm font-medium">{taskTitle}</div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("claim.role_note")} <span className="text-destructive">*</span></Label>
            <Textarea
              rows={4}
              value={roleNote}
              onChange={(e) => setRoleNote(e.target.value)}
              placeholder={t("claim.role_placeholder")}
            />
          </div>

          <div className="space-y-1.5">
            <Label>{t("claim.share_pct")} <span className="text-destructive">*</span></Label>
            <Input
              type="number"
              min={1}
              max={100}
              step={1}
              value={sharePct}
              onChange={(e) => setSharePct(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-2">
              <Paperclip className="size-4" /> {t("claim.attachments")}
            </Label>
            <p className="text-xs text-muted-foreground">{t("claim.attachments_hint")}</p>
            <Input
              type="file"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
            {files.length > 0 && (
              <ul className="mt-2 space-y-1">
                {files.map((f, i) => (
                  <li key={i} className="flex items-center justify-between rounded-md border border-border bg-background px-2 py-1 text-xs">
                    <span className="truncate">{f.name}</span>
                    <button
                      type="button"
                      onClick={() => setFiles(files.filter((_, idx) => idx !== i))}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label="remove"
                    >
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button
            onClick={() => submit.mutate()}
            disabled={submit.isPending || !roleNote.trim() || !sharePct}
          >
            {submit.isPending ? t("common.saving") : t("claim.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}