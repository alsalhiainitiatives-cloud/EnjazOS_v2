import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n, type DictKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { TASK_PRIORITIES, TASK_STATUSES, type TaskWithRels, displayName } from "@/lib/tasks";
import { listManagers } from "@/lib/verbal";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  task?: TaskWithRels | null;
  parentTaskId?: string | null;
}

type DraftSub = { key: string; title: string; assigneeId: string; dueDate: string };


export function TaskFormDialog({ open, onOpenChange, task, parentTaskId = null }: Props) {
  const { t, lang } = useI18n();
  const { user, profile } = useAuth();
  const qc = useQueryClient();
  const isEdit = !!task;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<typeof TASK_STATUSES[number]>("draft");
  const [priority, setPriority] = useState<typeof TASK_PRIORITIES[number]>("medium");
  const [assigneeId, setAssigneeId] = useState<string>("__none");
  const [departmentId, setDepartmentId] = useState<string>("__none");
  const [dueDate, setDueDate] = useState<string>("");
  const [origin, setOrigin] = useState<"platform" | "verbal_request">("platform");
  const [verbalManagerId, setVerbalManagerId] = useState<string>("__none");
  const [verbalNote, setVerbalNote] = useState<string>("");
  const [subtasks, setSubtasks] = useState<DraftSub[]>([]);

  useEffect(() => {
    if (!open) return;
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setStatus(task?.status ?? "draft");
    setPriority(task?.priority ?? "medium");
    setAssigneeId(task?.assignee_id ?? "__none");
    setDepartmentId(task?.department_id ?? profile?.department_id ?? "__none");
    setDueDate(task?.due_date ? task.due_date.slice(0, 10) : "");
    setOrigin((task as any)?.origin ?? "platform");
    setVerbalManagerId((task as any)?.verbal_manager_id ?? "__none");
    setVerbalNote((task as any)?.verbal_note ?? "");
    setSubtasks([]);
  }, [open, task, profile?.department_id]);

  const { data: people } = useQuery({
    queryKey: ["people-min"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name_ar, full_name_en, email, department_id")
        .eq("status", "active")
        .order("full_name_ar");
      if (error) throw error;
      return data ?? [];
    },
    enabled: open,
  });

  const { data: departments } = useQuery({
    queryKey: ["departments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("departments").select("*").order("name_ar");
      if (error) throw error;
      return data ?? [];
    },
    enabled: open,
  });

  const { data: managers } = useQuery({
    queryKey: ["managers-min"],
    queryFn: listManagers,
    enabled: open,
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        status,
        priority,
        assignee_id: assigneeId === "__none" ? null : assigneeId,
        department_id: departmentId === "__none" ? null : departmentId,
        due_date: dueDate ? new Date(dueDate).toISOString() : null,
        origin,
        verbal_manager_id: origin === "verbal_request" && verbalManagerId !== "__none" ? verbalManagerId : null,
        verbal_activation: origin === "verbal_request" ? ("pending" as const) : null,
        verbal_note: origin === "verbal_request" ? (verbalNote.trim() || null) : null,
      };
      if (isEdit && task) {
        const { error } = await supabase.from("tasks").update(payload).eq("id", task.id);
        if (error) throw error;
      } else {
        const insertPayload: any = { ...payload, created_by: user.id, parent_task_id: parentTaskId };
        if (origin === "verbal_request") insertPayload.status = "draft";
        const { data: created, error } = await supabase
          .from("tasks")
          .insert(insertPayload)
          .select("id")
          .single();
        if (error) throw error;
        const cleanSubs = subtasks.filter((s) => s.title.trim());
        if (created && cleanSubs.length > 0) {
          const rows = cleanSubs.map((s) => {
            const assignee = s.assigneeId === "__none" ? null : s.assigneeId;
            const deptId = assignee ? (people ?? []).find((p) => p.id === assignee)?.department_id ?? null : null;
            return {
              title: s.title.trim(),
              status: "draft" as const,
              priority: "medium" as const,
              assignee_id: assignee,
              department_id: deptId,
              due_date: s.dueDate ? new Date(s.dueDate).toISOString() : null,
              parent_task_id: created.id,
              created_by: user.id,
              origin: "platform" as const,
            };
          });
          const { error: subErr } = await supabase.from("tasks").insert(rows);
          if (subErr) throw subErr;
        }
      }
    },
    onSuccess: () => {
      toast.success(t(isEdit ? "tasks.saved" : "tasks.created"));
      qc.invalidateQueries({ queryKey: ["tasks"] });
      if (task) qc.invalidateQueries({ queryKey: ["task", task.id] });
      onOpenChange(false);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const addSub = () =>
    setSubtasks((prev) => [
      ...prev,
      { key: crypto.randomUUID(), title: "", assigneeId: "__none", dueDate: "" },
    ]);
  const updateSub = (key: string, patch: Partial<DraftSub>) =>
    setSubtasks((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const removeSub = (key: string) => setSubtasks((prev) => prev.filter((s) => s.key !== key));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t(isEdit ? "tasks.edit" : "tasks.create")}</DialogTitle>
          <DialogDescription>{t("tasks.subtitle")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{t("tasks.field_title")} <span className="text-destructive">*</span></Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("tasks.placeholder.title")} />
          </div>

          <div className="space-y-1.5">
            <Label>{t("tasks.field_description")}</Label>
            <Textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("tasks.placeholder.desc")} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("tasks.field_status")}</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>{t(`tasks.status.${s}` as DictKey)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("tasks.field_priority")}</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as typeof priority)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>{t(`tasks.priority.${p}` as DictKey)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("tasks.field_assignee")}</Label>
              <Select
                value={assigneeId}
                onValueChange={(v) => {
                  setAssigneeId(v);
                  if (v !== "__none") {
                    const p = (people ?? []).find((x) => x.id === v);
                    if (p?.department_id) setDepartmentId(p.department_id);
                  }
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">{t("common.unassigned")}</SelectItem>
                  {(people ?? []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {displayName(p, lang) || p.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("tasks.field_department")}</Label>
              <Select value={departmentId} onValueChange={setDepartmentId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">{t("common.none")}</SelectItem>
                  {(departments ?? []).map((d) => (
                    <SelectItem key={d.id} value={d.id}>{lang === "ar" ? d.name_ar : d.name_en}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t("tasks.field_due")}</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>{t("verbal.origin_label")}</Label>
              <Select value={origin} onValueChange={(v) => setOrigin(v as "platform" | "verbal_request")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="platform">{t("verbal.origin_platform")}</SelectItem>
                  <SelectItem value="verbal_request">{t("verbal.origin_verbal")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {origin === "verbal_request" && (
              <>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>{t("verbal.manager")} <span className="text-destructive">*</span></Label>
                  <Select value={verbalManagerId} onValueChange={setVerbalManagerId}>
                    <SelectTrigger><SelectValue placeholder={t("verbal.pick_manager")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">{t("verbal.pick_manager")}</SelectItem>
                      {(managers ?? []).map((m: any) => (
                        <SelectItem key={m.id} value={m.id}>
                          {displayName(m, lang) || m.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>{t("verbal.note")}</Label>
                  <Textarea rows={2} value={verbalNote} onChange={(e) => setVerbalNote(e.target.value)} />
                  <p className="text-xs text-muted-foreground">{t("verbal.pending_hint")}</p>
                </div>
              </>
            )}
          </div>

          {!isEdit && (
            <div className="space-y-2 rounded-lg border border-dashed border-border p-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">{t("tasks.subtasks")}</Label>
                <Button type="button" size="sm" variant="outline" onClick={addSub}>
                  <Plus className="size-4" /> {t("tasks.subtask_add")}
                </Button>
              </div>
              {subtasks.length === 0 ? (
                <p className="text-xs text-muted-foreground">{t("tasks.subtask_empty")}</p>
              ) : (
                <div className="space-y-2">
                  {subtasks.map((s) => (
                    <div key={s.key} className="grid gap-2 rounded-md border border-border p-2 sm:grid-cols-[1fr_180px_150px_auto]">
                      <Input
                        value={s.title}
                        onChange={(e) => updateSub(s.key, { title: e.target.value })}
                        placeholder={t("tasks.subtask_title_placeholder")}
                      />
                      <Select value={s.assigneeId} onValueChange={(v) => updateSub(s.key, { assigneeId: v })}>
                        <SelectTrigger><SelectValue placeholder={t("tasks.field_assignee")} /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none">{t("common.unassigned")}</SelectItem>
                          {(people ?? []).map((p) => (
                            <SelectItem key={p.id} value={p.id}>{displayName(p, lang) || p.email}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        type="date"
                        value={s.dueDate}
                        onChange={(e) => updateSub(s.key, { dueDate: e.target.value })}
                      />
                      <Button type="button" size="icon" variant="ghost" onClick={() => removeSub(s.key)} aria-label="Remove">
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>


        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button
            onClick={() => save.mutate()}
            disabled={!title.trim() || save.isPending || (origin === "verbal_request" && verbalManagerId === "__none")}
          >
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
