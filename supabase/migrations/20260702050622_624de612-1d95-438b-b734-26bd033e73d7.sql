ALTER TABLE public.task_contribution_claims DROP CONSTRAINT IF EXISTS task_contribution_claims_task_id_claimant_id_status_key;
CREATE UNIQUE INDEX task_contribution_claims_one_pending_per_user
  ON public.task_contribution_claims (task_id, claimant_id)
  WHERE status = 'pending';