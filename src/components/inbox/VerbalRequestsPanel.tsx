import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Megaphone, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useI18n, relativeTime, formatDate } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { displayName, initialsOf } from "@/lib/tasks";
import { PriorityBadge } from "@/components/tasks/TaskBadge";
import { fetchMyVerbalPending, approveVerbal, dismissVerbal } from "@/lib/verbal";

export function VerbalRequestsPanel() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["verbal-pending", user?.id],
    queryFn: () => fetchMyVerbalPending(user!.id),
    enabled: !!user,
  });

  const act = useMutation({
    mutationFn: async ({ id, approve, note }: { id: string; approve: boolean; note?: string }) =>
      approve ? approveVerbal(id, note) : dismissVerbal(id, note),
    onSuccess: () => {
      toast.success(t("collab.responded"));
      qc.invalidateQueries({ queryKey: ["verbal-pending"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["notif-list"] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const rows = (data ?? []) as any[];
  if (isLoading) return null;
  if (rows.length === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Megaphone className="size-5 text-primary" />
        {t("verbal.review_title")}
        <Badge variant="secondary" className="h-5 px-1.5 text-[10px] tabular-nums">{rows.length}</Badge>
      </h2>
      <ul className="space-y-3">
        {rows.map((tk: any) => (
          <VerbalCard key={tk.id} task={tk} onDecide={(approve, note) => act.mutate({ id: tk.id, approve, note })} busy={act.isPending} />
        ))}
      </ul>
    </section>
  );
}

function VerbalCard({ task, onDecide, busy }: { task: any; onDecide: (a: boolean, n?: string) => void; busy: boolean }) {
  const { t, lang } = useI18n();
  const [note, setNote] = useState("");
  const deptName = task.department ? (lang === "ar" ? task.department.name_ar : task.department.name_en) : null;
  return (
    <li className="surface-card p-4">
      <div className="flex items-start gap-3">
        <Avatar className="size-10 shrink-0">
          {task.creator?.avatar_url && <AvatarImage src={task.creator.avatar_url} />}
          <AvatarFallback className="bg-primary-soft text-primary">
            {initialsOf(displayName(task.creator, lang))}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted-foreground">
            {t("verbal.requested_by")} · {displayName(task.creator, lang)} · {relativeTime(task.created_at, lang)}
          </div>
          <h3 className="mt-0.5 text-base font-semibold">{task.title}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <PriorityBadge priority={task.priority} />
            {deptName && <Badge variant="outline">{deptName}</Badge>}
            {task.due_date && <Badge variant="outline">{formatDate(task.due_date, lang)}</Badge>}
          </div>
          {task.description && (
            <p className="mt-2 rounded-md bg-muted/50 px-3 py-2 text-sm whitespace-pre-wrap">{task.description}</p>
          )}
          {task.verbal_note && (
            <p className="mt-2 rounded-md bg-info/5 border border-info/20 px-3 py-2 text-sm whitespace-pre-wrap">{task.verbal_note}</p>
          )}

          <div className="mt-3 space-y-2 rounded-md border border-border bg-background p-3">
            <Label className="text-xs">{t("claim.decision_note")}</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="flex gap-2">
              <Button size="sm" onClick={() => onDecide(true, note.trim() || undefined)} disabled={busy}>
                <CheckCircle2 className="size-4" /> {t("verbal.activate")}
              </Button>
              <Button size="sm" variant="outline" onClick={() => onDecide(false, note.trim() || undefined)} disabled={busy}>
                <XCircle className="size-4" /> {t("verbal.dismiss")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}