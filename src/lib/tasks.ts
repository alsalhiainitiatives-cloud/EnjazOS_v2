import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type TaskStatus = Database["public"]["Enums"]["task_status"];
export type TaskPriority = Database["public"]["Enums"]["task_priority"];
export type TaskRow = Database["public"]["Tables"]["tasks"]["Row"];

export const TASK_STATUSES: TaskStatus[] = ["draft", "todo", "in_progress", "in_review", "revision_requested", "done", "cancelled"];
export const TASK_PRIORITIES: TaskPriority[] = ["low", "medium", "high", "urgent"];

export type TaskWithRels = TaskRow & {
  assignee: { id: string; full_name_ar: string | null; full_name_en: string | null; avatar_url: string | null } | null;
  creator: { id: string; full_name_ar: string | null; full_name_en: string | null } | null;
  department: { id: string; name_ar: string; name_en: string } | null;
};

const SELECT = `
  *,
  assignee:profiles!tasks_assignee_id_fkey(id, full_name_ar, full_name_en, avatar_url),
  creator:profiles!tasks_created_by_fkey(id, full_name_ar, full_name_en),
  department:departments!tasks_department_id_fkey(id, name_ar, name_en)
`;

export async function fetchTasks(): Promise<TaskWithRels[]> {
  const { data, error } = await supabase
    .from("tasks")
    .select(SELECT)
    .is("parent_task_id", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as TaskWithRels[];
}

export type TaskScope = "direct" | "supporting" | "others" | "pending_invite" | "other";
export type ScopedTask = TaskWithRels & { my_scope: TaskScope };

/**
 * Fetch tasks together with the viewer's collaborator relationship,
 * so the UI can split between "my direct", "supporting", "others in my
 * department", and "all organization" scopes. Pending-only invites are
 * flagged so they can be filtered out (they belong in /inbox).
 */
export async function fetchTasksWithScope(userId: string): Promise<ScopedTask[]> {
  const [tasksRes, collabRes, meRes, subtaskRes] = await Promise.all([
    supabase
      .from("tasks")
      .select(SELECT)
      .is("parent_task_id", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("task_collaborators")
      .select("task_id,status")
      .eq("user_id", userId)
      .in("status", ["accepted", "pending"]),
    supabase.from("profiles").select("department_id").eq("id", userId).maybeSingle(),
    // Sub-tasks assigned to the user surface their parent as "supporting".
    supabase
      .from("tasks")
      .select("parent_task_id")
      .eq("assignee_id", userId)
      .not("parent_task_id", "is", null),
  ]);
  if (tasksRes.error) throw tasksRes.error;
  if (collabRes.error) throw collabRes.error;
  if (subtaskRes.error) throw subtaskRes.error;

  const accepted = new Set<string>();
  const pending = new Set<string>();
  for (const c of (collabRes.data ?? []) as { task_id: string; status: string }[]) {
    if (c.status === "accepted") accepted.add(c.task_id);
    else if (c.status === "pending") pending.add(c.task_id);
  }
  for (const s of (subtaskRes.data ?? []) as { parent_task_id: string | null }[]) {
    if (s.parent_task_id) accepted.add(s.parent_task_id);
  }
  const myDept = (meRes.data as { department_id: string | null } | null)?.department_id ?? null;

  const rows = (tasksRes.data ?? []) as unknown as TaskWithRels[];
  return rows.map((t) => {
    let scope: TaskScope = "other";
    if (t.assignee_id === userId || t.created_by === userId) scope = "direct";
    else if (accepted.has(t.id)) scope = "supporting";
    else if (pending.has(t.id)) scope = "pending_invite";
    else if (myDept && t.department_id === myDept) scope = "others";
    return { ...t, my_scope: scope };
  });
}


export async function fetchTask(id: string): Promise<TaskWithRels | null> {
  const { data, error } = await supabase.from("tasks").select(SELECT).eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as unknown as TaskWithRels) ?? null;
}

export function statusTone(s: TaskStatus): string {
  switch (s) {
    case "draft": return "bg-muted/60 text-muted-foreground border-dashed border-border";
    case "todo": return "bg-muted text-muted-foreground border-border";
    case "in_progress": return "bg-info/10 text-info border-info/20";
    case "in_review": return "bg-gold/15 text-[color:oklch(0.50_0.10_80)] border-gold/30";
    case "revision_requested": return "bg-warning/15 text-[color:oklch(0.45_0.12_70)] border-warning/30";
    case "done": return "bg-success/10 text-success border-success/20";
    case "cancelled": return "bg-destructive/10 text-destructive border-destructive/20";
  }
  return "bg-muted text-muted-foreground border-border";
}

export function priorityTone(p: TaskPriority): string {
  switch (p) {
    case "low": return "bg-muted text-muted-foreground border-border";
    case "medium": return "bg-info/10 text-info border-info/20";
    case "high": return "bg-warning/15 text-[color:oklch(0.45_0.12_70)] border-warning/30";
    case "urgent": return "bg-destructive/10 text-destructive border-destructive/20";
  }
}

export function displayName(
  p: { full_name_ar?: string | null; full_name_en?: string | null } | null | undefined,
  lang: "ar" | "en",
): string {
  if (!p) return "";
  return (lang === "ar" ? p.full_name_ar : p.full_name_en) ?? p.full_name_en ?? p.full_name_ar ?? "";
}

export function initialsOf(name: string): string {
  return (name || "?")
    .split(" ")
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
