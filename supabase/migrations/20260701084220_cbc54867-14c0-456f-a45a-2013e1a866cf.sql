-- Feature 1: Extend task lifecycle with "revision_requested"
-- Feature 2: Self-claimed collaborative contributions
-- Feature 3: Retroactive verbal task digitization

ALTER TYPE public.task_status ADD VALUE IF NOT EXISTS 'revision_requested';
ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'revision_requested';
ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'claim_submitted';
ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'claim_approved';
ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'claim_rejected';
ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'verbal_submitted';
ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'verbal_activated';
ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'verbal_dismissed';

DO $$ BEGIN
  CREATE TYPE public.task_origin AS ENUM ('platform', 'verbal_request');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.verbal_activation_status AS ENUM ('pending', 'approved', 'dismissed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS origin public.task_origin NOT NULL DEFAULT 'platform',
  ADD COLUMN IF NOT EXISTS verbal_manager_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS verbal_activation public.verbal_activation_status,
  ADD COLUMN IF NOT EXISTS verbal_activated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verbal_note TEXT;

CREATE INDEX IF NOT EXISTS idx_tasks_verbal_pending
  ON public.tasks(verbal_manager_id)
  WHERE origin = 'verbal_request' AND verbal_activation = 'pending';

CREATE TABLE IF NOT EXISTS public.task_contribution_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  claimant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_note TEXT NOT NULL,
  proposed_share_pct NUMERIC(5,2) NOT NULL CHECK (proposed_share_pct > 0 AND proposed_share_pct <= 100),
  attachment_urls TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  decision_note TEXT,
  approved_share_pct NUMERIC(5,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_claims_task ON public.task_contribution_claims(task_id);
CREATE INDEX IF NOT EXISTS idx_claims_claimant ON public.task_contribution_claims(claimant_id);
CREATE INDEX IF NOT EXISTS idx_claims_status ON public.task_contribution_claims(status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_contribution_claims TO authenticated;
GRANT ALL ON public.task_contribution_claims TO service_role;

ALTER TABLE public.task_contribution_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "claim_insert_self" ON public.task_contribution_claims;
CREATE POLICY "claim_insert_self" ON public.task_contribution_claims
  FOR INSERT TO authenticated
  WITH CHECK (claimant_id = auth.uid());

DROP POLICY IF EXISTS "claim_select_stakeholders" ON public.task_contribution_claims;
CREATE POLICY "claim_select_stakeholders" ON public.task_contribution_claims
  FOR SELECT TO authenticated
  USING (
    claimant_id = auth.uid()
    OR public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_id
        AND (
          t.created_by = auth.uid()
          OR t.assignee_id = auth.uid()
          OR public.is_dept_manager(auth.uid(), t.department_id)
        )
    )
  );

DROP POLICY IF EXISTS "claim_update_reviewer_or_owner" ON public.task_contribution_claims;
CREATE POLICY "claim_update_reviewer_or_owner" ON public.task_contribution_claims
  FOR UPDATE TO authenticated
  USING (
    (claimant_id = auth.uid() AND status = 'pending')
    OR public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_id
        AND (t.created_by = auth.uid() OR t.assignee_id = auth.uid()
             OR public.is_dept_manager(auth.uid(), t.department_id))
    )
  )
  WITH CHECK (true);

DROP POLICY IF EXISTS "claim_delete_self_pending" ON public.task_contribution_claims;
CREATE POLICY "claim_delete_self_pending" ON public.task_contribution_claims
  FOR DELETE TO authenticated
  USING (claimant_id = auth.uid() AND status = 'pending');

DROP TRIGGER IF EXISTS trg_claims_updated_at ON public.task_contribution_claims;
CREATE TRIGGER trg_claims_updated_at
  BEFORE UPDATE ON public.task_contribution_claims
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();