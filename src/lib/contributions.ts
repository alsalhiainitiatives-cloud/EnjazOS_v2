import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type CollaboratorRow = Database["public"]["Tables"]["task_collaborators"]["Row"];
export type ContributionRow = Database["public"]["Tables"]["task_contributions"]["Row"];
export type EvidenceRow = Database["public"]["Tables"]["task_evidence"]["Row"];
export type ApprovalRow = Database["public"]["Tables"]["task_approvals"]["Row"];

type ProfileRef = {
  id: string;
  full_name_ar: string | null;
  full_name_en: string | null;
  avatar_url: string | null;
};

export type CollaboratorWithUser = CollaboratorRow & {
  user: ProfileRef | null;
  inviter: ProfileRef | null;
};

export type ContributionWithUser = ContributionRow & {
  contributor: ProfileRef | null;
  evidence: EvidenceRow[];
};

export type ApprovalWithUser = ApprovalRow & {
  approver: ProfileRef | null;
};

/* ---------------- Collaborators ---------------- */

export async function fetchCollaborators(taskId: string): Promise<CollaboratorWithUser[]> {
  const { data, error } = await supabase
    .from("task_collaborators")
    .select(
      "*, user:profiles!task_collaborators_user_id_fkey(id,full_name_ar,full_name_en,avatar_url), inviter:profiles!task_collaborators_invited_by_fkey(id,full_name_ar,full_name_en,avatar_url)",
    )
    .eq("task_id", taskId)
    .order("invited_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as CollaboratorWithUser[];
}

export async function inviteCollaborator(params: {
  taskId: string;
  userId: string;
  invitedBy: string;
  role?: "helper" | "co_owner";
  message?: string;
}) {
  const { error } = await supabase.from("task_collaborators").insert({
    task_id: params.taskId,
    user_id: params.userId,
    invited_by: params.invitedBy,
    role: params.role ?? "helper",
    message: params.message ?? null,
  });
  if (error) throw error;
}

export async function respondCollaborator(id: string, accept: boolean, reason?: string | null) {
  const { error } = await supabase
    .from("task_collaborators")
    .update({
      status: accept ? "accepted" : "declined",
      responded_at: new Date().toISOString(),
      decline_reason: accept ? null : reason?.trim() || null,
    })
    .eq("id", id);
  if (error) throw error;
}

export async function fetchMyPendingInvites(userId: string) {
  const { data, error } = await supabase
    .from("task_collaborators")
    .select(
      "*, inviter:profiles!task_collaborators_invited_by_fkey(id,full_name_ar,full_name_en,avatar_url,email), task:tasks!task_collaborators_task_id_fkey(id,title,description,status,priority,due_date,progress,created_at,assignee:profiles!tasks_assignee_id_fkey(id,full_name_ar,full_name_en,avatar_url),department:departments!tasks_department_id_fkey(id,name_ar,name_en))",
    )
    .eq("user_id", userId)
    .eq("status", "pending")
    .order("invited_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchMyInvitesAll(userId: string) {
  const { data, error } = await supabase
    .from("task_collaborators")
    .select(
      "*, inviter:profiles!task_collaborators_invited_by_fkey(id,full_name_ar,full_name_en,avatar_url,email), task:tasks!task_collaborators_task_id_fkey(id,title,description,status,priority,due_date,progress,created_at,assignee:profiles!tasks_assignee_id_fkey(id,full_name_ar,full_name_en,avatar_url),department:departments!tasks_department_id_fkey(id,name_ar,name_en))",
    )
    .eq("user_id", userId)
    .order("invited_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function countPendingInvites(userId: string) {
  const { count, error } = await supabase
    .from("task_collaborators")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "pending");
  if (error) throw error;
  return count ?? 0;
}

/* ---------------- Contributions ---------------- */

export async function fetchContributions(taskId: string): Promise<ContributionWithUser[]> {
  const { data, error } = await supabase
    .from("task_contributions")
    .select(
      "*, contributor:profiles!task_contributions_contributor_id_fkey(id,full_name_ar,full_name_en,avatar_url), evidence:task_evidence(*)",
    )
    .eq("task_id", taskId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as ContributionWithUser[];
}

async function sha256OfFile(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function sanitizeFileName(name: string) {
  return name.replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(-120);
}

export async function logContribution(params: {
  taskId: string;
  contributorId: string;
  note: string;
  hoursSpent?: number | null;
  startedAt?: string | null;
  endedAt?: string | null;
  kind?: "self_logged" | "requested" | "assigned";
  files?: File[];
  externalLinks?: string[];
}) {
  // Insert as UNSUBMITTED first: the owner-notification trigger now fires
  // only when `submitted` flips to true, i.e. after every attachment has
  // finished uploading. This prevents "new contribution" notifications for
  // contributions whose evidence hasn't landed yet (or never lands).
  const { data: contrib, error } = await supabase
    .from("task_contributions")
    .insert({
      task_id: params.taskId,
      contributor_id: params.contributorId,
      note: params.note,
      hours_spent: params.hoursSpent ?? null,
      started_at: params.startedAt ?? null,
      ended_at: params.endedAt ?? null,
      kind: params.kind ?? "self_logged",
      submitted: false,
    })
    .select()
    .single();
  if (error) throw error;

  // Upload files to storage
  for (const f of params.files ?? []) {
    const safe = sanitizeFileName(f.name);
    const path = `${params.taskId}/${contrib.id}/${Date.now()}_${safe}`;
    const hash = await sha256OfFile(f).catch(() => null);
    const { error: upErr } = await supabase.storage.from("task-evidence").upload(path, f, {
      upsert: false,
      contentType: f.type || "application/octet-stream",
    });
    if (upErr) throw upErr;
    const { error: evErr } = await supabase.from("task_evidence").insert({
      task_id: params.taskId,
      contribution_id: contrib.id,
      uploaded_by: params.contributorId,
      file_path: path,
      file_name: f.name,
      mime_type: f.type || null,
      size_bytes: f.size,
      sha256: hash,
      kind: f.type.startsWith("image/") ? "image" : "file",
    });
    if (evErr) throw evErr;
  }

  // External links
  for (const link of (params.externalLinks ?? []).filter(Boolean)) {
    await supabase.from("task_evidence").insert({
      task_id: params.taskId,
      contribution_id: contrib.id,
      uploaded_by: params.contributorId,
      external_url: link,
      kind: "link",
    });
  }

  // All evidence is in place — submit. This is the moment the DB trigger
  // notifies the task owner.
  const { error: submitErr } = await supabase
    .from("task_contributions")
    .update({ submitted: true })
    .eq("id", contrib.id);
  if (submitErr) throw submitErr;

  return { ...contrib, submitted: true };
}

export async function getEvidenceSignedUrl(path: string) {
  const { data, error } = await supabase.storage
    .from("task-evidence")
    .createSignedUrl(path, 60 * 60); // 1h
  if (error) throw error;
  return data.signedUrl;
}

/* ---------------- Approvals ---------------- */

export async function fetchApproval(taskId: string): Promise<ApprovalWithUser | null> {
  const { data, error } = await supabase
    .from("task_approvals")
    .select(
      "*, approver:profiles!task_approvals_approver_id_fkey(id,full_name_ar,full_name_en,avatar_url)",
    )
    .eq("task_id", taskId)
    .order("decided_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as ApprovalWithUser) ?? null;
}

export async function submitApproval(params: {
  taskId: string;
  approverId: string;
  decision: "approved" | "rejected" | "needs_review";
  finalContributions: Record<string, number>;
  notes?: string;
}) {
  const { error } = await supabase.from("task_approvals").insert({
    task_id: params.taskId,
    approver_id: params.approverId,
    decision: params.decision,
    final_contributions: params.finalContributions,
    notes: params.notes ?? null,
  });
  if (error) throw error;
}

/**
 * Suggest a contribution split based on hours (60%) and evidence count (40%).
 * Falls back to equal split when no signals exist.
 */
export function suggestSplit(contributions: ContributionWithUser[]): Record<string, number> {
  const map = new Map<string, { hours: number; evidence: number }>();
  for (const c of contributions) {
    const cur = map.get(c.contributor_id) ?? { hours: 0, evidence: 0 };
    cur.hours += Number(c.hours_spent ?? 0);
    cur.evidence += c.evidence?.length ?? 0;
    map.set(c.contributor_id, cur);
  }
  const users = Array.from(map.keys());
  if (users.length === 0) return {};
  const totalHours = Array.from(map.values()).reduce((a, b) => a + b.hours, 0);
  const totalEv = Array.from(map.values()).reduce((a, b) => a + b.evidence, 0);

  const raw: Record<string, number> = {};
  for (const u of users) {
    const s = map.get(u)!;
    const hPart = totalHours > 0 ? (s.hours / totalHours) * 60 : 0;
    const ePart = totalEv > 0 ? (s.evidence / totalEv) * 40 : 0;
    const base = totalHours === 0 && totalEv === 0 ? 100 / users.length : hPart + ePart;
    raw[u] = base;
  }
  // Normalise to 100
  const sum = Object.values(raw).reduce((a, b) => a + b, 0) || 1;
  const out: Record<string, number> = {};
  for (const u of users) out[u] = Math.round((raw[u] / sum) * 1000) / 10;
  return out;
}
