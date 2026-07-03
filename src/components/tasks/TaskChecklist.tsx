import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ListChecks, HandHelping, ListTree } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { displayName, initialsOf } from "@/lib/tasks";

interface Props {
  taskId: string;
  taskAssigneeId: string | null;
  taskCreatedBy: string | null;
  locked: boolean;
}

interface ChecklistItem {
  id: string;
  kind: "subtask" | "contribution";
  title: string;
  done: boolean;
  canToggle: boolean;
  ownerId: string | null;
  ownerName: string;
  ownerAvatar: string | null;
}

export function TaskChecklist({ taskId, taskAssigneeId, taskCreatedBy, locked }: Props) {
  const { t, lang } = useI18n();
  const { user, isAdmin } = useAuth();
  const qc = useQueryClient();

  const label = lang === "ar" ? "قائمة المهام" : "To-Do List";
  const emptyText =
    lang === "ar"
      ? "لا توجد مهام فرعية أو مساهمات معتمدة بعد."
      : "No sub-tasks or approved contributions yet.";
  const weightLabel = lang === "ar" ? "وزن كل بند" : "Weight per item";
  const progressLabel = lang === "ar" ? "نسبة الإنجاز" : "Progress";
  const subtaskTag = lang === "ar" ? "مهمة فرعية" : "Sub-task";
  const contributionTag = lang === "ar" ? "مساهمة معتمدة" : "Approved contribution";

  const { data } = useQuery({
    queryKey: ["task-checklist", taskId],
    queryFn: async () => {
      const [subsRes, consRes] = await Promise.all([
        supabase
          .from("tasks")
          .select(
            "id, title, status, assignee_id, assignee:profiles!tasks_assignee_id_fkey(id,full_name_ar,full_name_en,avatar_url)",
          )
          .eq("parent_task_id", taskId)
          .order("created_at", { ascending: true }),
        supabase
          .from("task_contributions")
          .select(
            "id, note, status, completed_at, contributor_id, contributor:profiles!task_contributions_contributor_id_fkey(id,full_name_ar,full_name_en,avatar_url)",
          )
          .eq("task_id", taskId)
          .eq("status", "approved")
          .order("created_at", { ascending: true }),
      ]);
      if (subsRes.error) throw subsRes.error;
      if (consRes.error) throw consRes.error;
      return { subs: subsRes.data ?? [], cons: consRes.data ?? [] };
    },
  });

  const items: ChecklistItem[] = useMemo(() => {
    const result: ChecklistItem[] = [];
    for (const s of (data?.subs ?? []) as any[]) {
      result.push({
        id: `s:${s.id}`,
        kind: "subtask",
        title: s.title,
        done: s.status === "done",
        canToggle:
          !locked &&
          !!user &&
          (isAdmin ||
            s.assignee_id === user.id ||
            taskAssigneeId === user.id ||
            taskCreatedBy === user.id),
        ownerId: s.assignee_id,
        ownerName: displayName(s.assignee, lang),
        ownerAvatar: s.assignee?.avatar_url ?? null,
      });
    }
    for (const c of (data?.cons ?? []) as any[]) {
      result.push({
        id: `c:${c.id}`,
        kind: "contribution",
        title: c.note || contributionTag,
        done: !!c.completed_at,
        canToggle:
          !locked &&
          !!user &&
          (isAdmin || c.contributor_id === user.id || taskCreatedBy === user.id),
        ownerId: c.contributor_id,
        ownerName: displayName(c.contributor, lang),
        ownerAvatar: c.contributor?.avatar_url ?? null,
      });
    }
    return result;
  }, [data, lang, user, isAdmin, locked, taskAssigneeId, taskCreatedBy, contributionTag]);

  const done = items.filter((i) => i.done).length;
  const total = items.length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  // Largest-remainder distribution: weights always sum to exactly 100%.
  // e.g. 3 items → 34/33/33 (shown as "33–34%"), never 33+33+33 = 99%.
  const baseWeight = total === 0 ? 0 : Math.floor(100 / total);
  const bonusItems = total === 0 ? 0 : 100 - baseWeight * total; // first N items carry +1
  const weightDisplay =
    total === 0 ? "0%" : bonusItems === 0 ? `${baseWeight}%` : `${baseWeight}–${baseWeight + 1}%`;

  const toggle = useMutation({
    mutationFn: async ({ item, next }: { item: ChecklistItem; next: boolean }) => {
      if (item.kind === "subtask") {
        const { error } = await supabase
          .from("tasks")
          .update({ status: next ? "done" : "in_progress" })
          .eq("id", item.id.slice(2));
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("task_contributions")
          .update({ completed_at: next ? new Date().toISOString() : null })
          .eq("id", item.id.slice(2));
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["task-checklist", taskId] });
      qc.invalidateQueries({ queryKey: ["subtasks", taskId] });
      qc.invalidateQueries({ queryKey: ["task", taskId] });
      qc.invalidateQueries({ queryKey: ["task-contributions", taskId] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["tasks-scoped"] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <section className="rounded-lg border border-border bg-muted/20 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <ListChecks className="size-4 text-primary" /> {label}
          <span className="text-muted-foreground">
            ({done}/{total})
          </span>
        </h3>
        {total > 0 && (
          <Badge variant="secondary" className="text-[10px]">
            {weightLabel}: {weightDisplay}
          </Badge>
        )}
      </div>

      <div className="mb-3">
        <Progress value={pct} className="h-2" />
        <div className="mt-1 text-end text-[11px] text-muted-foreground tabular-nums">
          {progressLabel}: {pct}%
        </div>
      </div>

      {items.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-3 rounded-md border border-border bg-background/70 px-3 py-2"
            >
              <Checkbox
                checked={item.done}
                disabled={!item.canToggle || toggle.isPending}
                onCheckedChange={(v) => toggle.mutate({ item, next: !!v })}
                aria-label={item.title}
              />
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {item.kind === "subtask" ? (
                  <ListTree className="size-3.5 shrink-0 text-info" />
                ) : (
                  <HandHelping className="size-3.5 shrink-0 text-gold" />
                )}
                <span
                  className={`truncate text-sm ${item.done ? "line-through text-muted-foreground" : ""}`}
                >
                  {item.title}
                </span>
                <Badge variant="outline" className="ms-1 h-5 shrink-0 text-[10px]">
                  {item.kind === "subtask" ? subtaskTag : contributionTag}
                </Badge>
              </div>
              {item.ownerName && (
                <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Avatar className="size-5">
                    {item.ownerAvatar && <AvatarImage src={item.ownerAvatar} />}
                    <AvatarFallback className="bg-primary-soft text-primary text-[9px]">
                      {initialsOf(item.ownerName)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="max-w-[120px] truncate">{item.ownerName}</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
