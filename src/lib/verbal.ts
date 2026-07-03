import { supabase } from "@/integrations/supabase/client";

/** Verbal-request tasks awaiting my activation (I'm the named manager). */
export async function fetchMyVerbalPending(managerId: string) {
  const { data, error } = await supabase
    .from("tasks")
    .select(`
      *,
      creator:profiles!tasks_created_by_fkey(id, full_name_ar, full_name_en, avatar_url, email),
      department:departments!tasks_department_id_fkey(id, name_ar, name_en),
      assignee:profiles!tasks_assignee_id_fkey(id, full_name_ar, full_name_en, avatar_url)
    `)
    .eq("origin", "verbal_request")
    .eq("verbal_manager_id", managerId)
    .eq("verbal_activation", "pending")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function approveVerbal(taskId: string, note?: string) {
  const { error } = await supabase
    .from("tasks")
    .update({
      verbal_activation: "approved",
      verbal_activated_at: new Date().toISOString(),
      verbal_note: note ?? null,
      status: "todo",
    })
    .eq("id", taskId);
  if (error) throw error;
}

export async function dismissVerbal(taskId: string, note?: string) {
  const { error } = await supabase
    .from("tasks")
    .update({
      verbal_activation: "dismissed",
      verbal_activated_at: new Date().toISOString(),
      verbal_note: note ?? null,
      status: "cancelled",
    })
    .eq("id", taskId);
  if (error) throw error;
}

/** List of active managers a user can select as "the person who verbally requested". */
export async function listManagers() {
  const { data, error } = await supabase
    .from("user_roles")
    .select("user_id, role, profile:profiles!user_roles_user_id_fkey(id, full_name_ar, full_name_en, email, department_id, status)")
    .in("role", ["manager", "admin", "super_admin"]);
  if (error) throw error;
  const seen = new Set<string>();
  const out: any[] = [];
  for (const row of (data ?? []) as any[]) {
    if (!row.profile || row.profile.status !== "active") continue;
    if (seen.has(row.profile.id)) continue;
    seen.add(row.profile.id);
    out.push(row.profile);
  }
  return out;
}