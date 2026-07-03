import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, ListTree } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { displayName, initialsOf, type TaskWithRels } from "@/lib/tasks";
import { StatusBadge } from "./TaskBadge";

interface Props {
  parentTaskId: string;
  canManage: boolean;
  onOpen?: (id: string) => void;
}

const SELECT = `
  *,
  assignee:profiles!tasks_assignee_id_fkey(id, full_name_ar, full_name_en, avatar_url, department_id),
  department:departments!tasks_department_id_fkey(id, name_ar, name_en)
`;

export function SubtasksSection({ parentTaskId, canManage }: Props) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [assigneeId, setAssigneeId] = useState<string>("__none");

  const { data: subtasks } = useQuery({
    queryKey: ["subtasks", parentTaskId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select(SELECT)
        .eq("parent_task_id", parentTaskId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as TaskWithRels[];
    },
  });

  const { data: people } = useQuery({
    queryKey: ["people-min-dept"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name_ar, full_name_en, email, department_id")
        .eq("status", "active")
        .order("full_name_ar");
      if (error) throw error;
      return data ?? [];
    },
    enabled: adding,
  });

  const create = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      const assignee = assigneeId === "__none" ? null : assigneeId;
      const deptId = assignee ? people?.find((p) => p.id === assignee)?.department_id ?? null : null;
      const { error } = await supabase.from("tasks").insert({
        title: title.trim(),
        status: "draft",
        priority: "medium",
        assignee_id: assignee,
        department_id: deptId,
        parent_task_id: parentTaskId,
        created_by: user.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("tasks.subtask_added"));
      setTitle("");
      setAssigneeId("__none");
      setAdding(false);
      qc.invalidateQueries({ queryKey: ["subtasks", parentTaskId] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const shares = useMemo(() => {
    const list = subtasks ?? [];
    if (list.length === 0) return [];
    const map = new Map<string, { name: string; avatar: string | null; count: number }>();
    for (const st of list) {
      if (!st.assignee) continue;
      const key = st.assignee.id;
      const cur = map.get(key);
      const name = displayName(st.assignee, lang) || st.assignee.id;
      if (cur) cur.count += 1;
      else map.set(key, { name, avatar: st.assignee.avatar_url, count: 1 });
    }
    const total = list.length;
    return Array.from(map.values())
      .map((v) => ({ ...v, pct: Math.round((v.count / total) * 100) }))
      .sort((a, b) => b.pct - a.pct);
  }, [subtasks, lang]);

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <ListTree className="size-4" /> {t("tasks.subtasks")}
          <span className="text-muted-foreground">({subtasks?.length ?? 0})</span>
        </h3>
        {canManage && !adding && (
          <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
            <Plus className="size-4" /> {t("tasks.subtask_add")}
          </Button>
        )}
      </div>

      {adding && (
        <div className="mb-3 space-y-2 rounded-lg border border-dashed border-border p-3">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("tasks.subtask_title_placeholder")}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select value={assigneeId} onValueChange={setAssigneeId}>
              <SelectTrigger className="h-9 w-56"><SelectValue placeholder={t("tasks.field_assignee")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">{t("common.unassigned")}</SelectItem>
                {(people ?? []).map((p) => (
                  <SelectItem key={p.id} value={p.id}>{displayName(p, lang) || p.email}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="ms-auto flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => { setAdding(false); setTitle(""); }}>
                {t("common.cancel")}
              </Button>
              <Button size="sm" onClick={() => create.mutate()} disabled={!title.trim() || create.isPending}>
                {t("tasks.subtask_save")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {(subtasks ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground py-3">{t("tasks.subtask_empty")}</p>
      ) : (
        <ul className="space-y-2">
          {subtasks!.map((st) => (
            <li key={st.id} className="rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">{st.title}</span>
                    <StatusBadge status={st.status} />
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                    {st.assignee ? (
                      <span className="flex items-center gap-1.5">
                        <Avatar className="size-5">
                          {st.assignee.avatar_url && <AvatarImage src={st.assignee.avatar_url} />}
                          <AvatarFallback className="bg-primary-soft text-primary text-[9px]">
                            {initialsOf(displayName(st.assignee, lang))}
                          </AvatarFallback>
                        </Avatar>
                        {displayName(st.assignee, lang)}
                      </span>
                    ) : (
                      <span>{t("common.unassigned")}</span>
                    )}
                    {st.department && (
                      <span>· {lang === "ar" ? st.department.name_ar : st.department.name_en}</span>
                    )}
                  </div>
                </div>
                <div className="w-28 shrink-0">
                  <Progress value={st.progress ?? 0} className="h-1.5" />
                  <div className="mt-1 text-end text-[10px] text-muted-foreground">{st.progress ?? 0}%</div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {shares.length > 0 && (
        <div className="mt-4 rounded-lg border border-border bg-muted/30 p-3">
          <div className="mb-2 text-xs font-semibold text-muted-foreground">{t("tasks.share_summary")}</div>
          <ul className="space-y-1.5">
            {shares.map((s, i) => (
              <li key={i} className="flex items-center gap-2 text-sm">
                <Avatar className="size-5">
                  {s.avatar && <AvatarImage src={s.avatar} />}
                  <AvatarFallback className="bg-primary-soft text-primary text-[9px]">{initialsOf(s.name)}</AvatarFallback>
                </Avatar>
                <span className="flex-1 truncate">{s.name}</span>
                <span className="text-xs font-medium tabular-nums">{s.pct}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}