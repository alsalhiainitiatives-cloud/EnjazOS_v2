import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useI18n, formatDateTime } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { displayName, initialsOf, type TaskWithRels } from "@/lib/tasks";
import {
  fetchApproval,
  fetchContributions,
  submitApproval,
  suggestSplit,
  type ContributionWithUser,
} from "@/lib/contributions";

interface Props {
  task: TaskWithRels;
}

export function ApprovalPanel({ task }: Props) {
  const { t, lang } = useI18n();
  const { user, isAdmin } = useAuth();
  const qc = useQueryClient();

  const { data: contribs } = useQuery({
    queryKey: ["task-contributions", task.id],
    queryFn: () => fetchContributions(task.id),
  });

  const { data: approval } = useQuery({
    queryKey: ["task-approval", task.id],
    queryFn: () => fetchApproval(task.id),
  });

  // Build participants: assignee + contributors (unique)
  const participants = useMemo(() => {
    const m = new Map<
      string,
      { id: string; profile: ContributionWithUser["contributor"] | TaskWithRels["assignee"] }
    >();
    if (task.assignee) m.set(task.assignee.id, { id: task.assignee.id, profile: task.assignee });
    for (const c of contribs ?? []) {
      if (c.contributor && !m.has(c.contributor.id))
        m.set(c.contributor.id, { id: c.contributor.id, profile: c.contributor });
    }
    return Array.from(m.values());
  }, [task.assignee, contribs]);

  const [pcts, setPcts] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");

  // Init / re-suggest when contributions change
  useEffect(() => {
    const suggested = suggestSplit(contribs ?? []);
    // include assignee at minimum 0
    const base: Record<string, number> = {};
    for (const p of participants) base[p.id] = suggested[p.id] ?? 0;
    // If only assignee, give 100
    if (participants.length === 1) base[participants[0].id] = 100;
    setPcts(base);
  }, [contribs, participants.length]);

  const total = Object.values(pcts).reduce((a, b) => a + Number(b || 0), 0);
  const totalRounded = Math.round(total * 10) / 10;

  const canApprove = isAdmin; // dept-manager check is enforced by RLS; UI hint only
  const locked = !!task.locked_at;

  const approve = useMutation({
    mutationFn: async (decision: "approved" | "rejected" | "needs_review") => {
      if (!user) throw new Error("");
      if (decision === "approved" && Math.abs(100 - totalRounded) > 0.5) {
        throw new Error(t("approval.must_total"));
      }
      const final: Record<string, number> = {};
      for (const [k, v] of Object.entries(pcts)) final[k] = Math.round(Number(v) * 10) / 10;
      await submitApproval({
        taskId: task.id,
        approverId: user.id,
        decision,
        finalContributions: final,
        notes: notes.trim() || undefined,
      });
    },
    onSuccess: (_d, decision) => {
      if (decision === "approved") toast.success(t("approval.approved_msg"));
      else toast.success(t("approval.responded" as never) || "Saved");
      qc.invalidateQueries({ queryKey: ["task", task.id] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["task-approval", task.id] });
      qc.invalidateQueries({ queryKey: ["task-activity", task.id] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  if (locked && approval) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-success/30 bg-success/10 p-4">
          <div className="flex items-center gap-2 text-success font-semibold">
            <Lock className="size-4" /> {t("approval.locked")}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {displayName(approval.approver, lang)} · {formatDateTime(approval.decided_at, lang)}
          </p>
          {approval.notes && <p className="mt-2 text-sm">{approval.notes}</p>}
        </div>
        <div>
          <h4 className="mb-2 text-sm font-semibold">{t("approval.contributors")}</h4>
          <ul className="space-y-1.5">
            {Object.entries((approval.final_contributions as Record<string, number>) ?? {}).map(
              ([uid, pct]) => {
                const p = participants.find((x) => x.id === uid);
                return (
                  <li
                    key={uid}
                    className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <Avatar className="size-6">
                        {p?.profile?.avatar_url && <AvatarImage src={p.profile.avatar_url} />}
                        <AvatarFallback className="text-[10px]">
                          {initialsOf(displayName(p?.profile ?? null, lang))}
                        </AvatarFallback>
                      </Avatar>
                      {displayName(p?.profile ?? null, lang) || uid.slice(0, 8)}
                    </div>
                    <span className="font-semibold tabular-nums">{pct}%</span>
                  </li>
                );
              },
            )}
          </ul>
        </div>
      </div>
    );
  }

  if (participants.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-6 text-center">
        {t("approval.no_contributors")}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="size-4 text-primary" /> {t("approval.suggested")}
      </div>

      <ul className="space-y-2">
        {participants.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
            <Avatar className="size-8">
              {p.profile?.avatar_url && <AvatarImage src={p.profile.avatar_url} />}
              <AvatarFallback className="bg-primary-soft text-primary text-[10px]">
                {initialsOf(displayName(p.profile, lang))}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{displayName(p.profile, lang)}</div>
              {task.assignee?.id === p.id && (
                <div className="text-[11px] text-primary">{t("tasks.field_assignee")}</div>
              )}
            </div>
            <div className="flex items-center gap-1">
              <Input
                type="number"
                min="0"
                max="100"
                step="0.5"
                className="w-20 h-9 text-end tabular-nums"
                dir="ltr"
                value={pcts[p.id] ?? 0}
                onChange={(e) => setPcts((cur) => ({ ...cur, [p.id]: Number(e.target.value) }))}
                disabled={!canApprove}
              />
              <span className="text-sm text-muted-foreground">%</span>
            </div>
          </li>
        ))}
      </ul>

      <div
        className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${
          Math.abs(100 - totalRounded) < 0.5
            ? "border-success/30 bg-success/10 text-success"
            : "border-destructive/30 bg-destructive/10 text-destructive"
        }`}
      >
        <span>{t("approval.total")}</span>
        <span className="font-semibold tabular-nums">{totalRounded}%</span>
      </div>

      <div className="space-y-1.5">
        <Label>{t("approval.notes")}</Label>
        <Textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={!canApprove}
        />
      </div>

      {!canApprove && (
        <p className="text-xs text-muted-foreground">{t("approval.only_managers")}</p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => approve.mutate("approved")}
          disabled={!canApprove || approve.isPending}
        >
          <CheckCircle2 className="size-4" /> {t("approval.approve")}
        </Button>
        <Button
          variant="outline"
          onClick={() => approve.mutate("needs_review")}
          disabled={!canApprove || approve.isPending}
        >
          {t("approval.needs_review")}
        </Button>
        <Button
          variant="ghost"
          className="text-destructive"
          onClick={() => approve.mutate("rejected")}
          disabled={!canApprove || approve.isPending}
        >
          {t("approval.reject")}
        </Button>
      </div>
    </div>
  );
}
