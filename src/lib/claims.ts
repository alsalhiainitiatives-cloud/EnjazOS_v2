import { supabase } from "@/integrations/supabase/client";

export type ClaimStatus = "pending" | "approved" | "rejected";

export interface ClaimRow {
  id: string;
  task_id: string;
  claimant_id: string;
  role_note: string;
  proposed_share_pct: number;
  approved_share_pct: number | null;
  attachment_urls: string[];
  status: ClaimStatus;
  reviewer_id: string | null;
  reviewed_at: string | null;
  decision_note: string | null;
  created_at: string;
  updated_at: string;
}

const CLAIM_SELECT = `
  *,
  claimant:profiles!task_contribution_claims_claimant_id_fkey(id, full_name_ar, full_name_en, avatar_url, email),
  task:tasks!task_contribution_claims_task_id_fkey(id, title, status, priority, description, department_id, created_by, assignee_id,
    department:departments!tasks_department_id_fkey(id, name_ar, name_en),
    assignee:profiles!tasks_assignee_id_fkey(id, full_name_ar, full_name_en, avatar_url)
  )
`;

export async function fetchMyClaims(userId: string) {
  const { data, error } = await supabase
    .from("task_contribution_claims")
    .select(CLAIM_SELECT)
    .eq("claimant_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/** All visible-to-me claims that are still pending — used for "review inbox". */
export async function fetchClaimsToReview(userId: string) {
  const { data, error } = await supabase
    .from("task_contribution_claims")
    .select(CLAIM_SELECT)
    .eq("status", "pending")
    .neq("claimant_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchClaimsForTask(taskId: string) {
  const { data, error } = await supabase
    .from("task_contribution_claims")
    .select(CLAIM_SELECT)
    .eq("task_id", taskId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createClaim(input: {
  taskId: string;
  claimantId: string;
  roleNote: string;
  proposedSharePct: number;
  files: File[];
}): Promise<string> {
  // 1) Reuse an existing pending claim from same user on same task if present
  //    (the DB has a partial unique index blocking two pending claims).
  const { data: existing, error: findErr } = await supabase
    .from("task_contribution_claims")
    .select("id, attachment_urls")
    .eq("task_id", input.taskId)
    .eq("claimant_id", input.claimantId)
    .eq("status", "pending")
    .maybeSingle();
  if (findErr) throw findErr;

  let claimId: string;
  let existingUrls: string[] = [];
  let createdNew = false;

  if (existing?.id) {
    claimId = existing.id as string;
    existingUrls = (existing.attachment_urls as string[] | null) ?? [];
    const { error: updErr } = await supabase
      .from("task_contribution_claims")
      .update({
        role_note: input.roleNote.trim(),
        proposed_share_pct: input.proposedSharePct,
      })
      .eq("id", claimId);
    if (updErr) throw updErr;
  } else {
    const { data: inserted, error: insErr } = await supabase
      .from("task_contribution_claims")
      .insert({
        task_id: input.taskId,
        claimant_id: input.claimantId,
        role_note: input.roleNote.trim(),
        proposed_share_pct: input.proposedSharePct,
      })
      .select("id")
      .single();
    if (insErr) throw insErr;
    claimId = inserted.id as string;
    createdNew = true;
  }

  // 2) Upload attachments — path MUST start with the task uuid to satisfy
  //    the storage RLS policy on task-evidence (can_see_task on split_part 1).
  const newUrls: string[] = [];
  try {
    for (const f of input.files) {
      const safeName = f.name.replace(/[^\w.\-]+/g, "_");
      const path = `${input.taskId}/claims/${claimId}/${Date.now()}_${safeName}`;
      const { error: upErr } = await supabase.storage
        .from("task-evidence")
        .upload(path, f, { upsert: false, contentType: f.type || "application/octet-stream" });
      if (upErr) throw upErr;
      newUrls.push(path);
    }
  } catch (e) {
    // Roll back a brand-new claim so the user can retry cleanly.
    if (createdNew) {
      await supabase.from("task_contribution_claims").delete().eq("id", claimId);
    }
    throw e;
  }

  const finalUrls = [...existingUrls, ...newUrls];
  if (newUrls.length > 0) {
    const { error: updErr } = await supabase
      .from("task_contribution_claims")
      .update({ attachment_urls: finalUrls })
      .eq("id", claimId);
    if (updErr) throw updErr;
  }
  return claimId;
}


export async function decideClaim(params: {
  id: string;
  reviewerId: string;
  approve: boolean;
  approvedSharePct?: number;
  decisionNote?: string;
}) {
  const { error } = await supabase
    .from("task_contribution_claims")
    .update({
      status: params.approve ? "approved" : "rejected",
      reviewer_id: params.reviewerId,
      reviewed_at: new Date().toISOString(),
      decision_note: params.decisionNote ?? null,
      approved_share_pct: params.approve ? (params.approvedSharePct ?? null) : null,
    })
    .eq("id", params.id);
  if (error) throw error;
}

/** Signed URL helper for private bucket file paths. */
export async function signedEvidenceUrl(path: string, expiresIn = 300): Promise<string | null> {
  const { data, error } = await supabase.storage
    .from("task-evidence")
    .createSignedUrl(path, expiresIn);
  if (error) return null;
  return data?.signedUrl ?? null;
}