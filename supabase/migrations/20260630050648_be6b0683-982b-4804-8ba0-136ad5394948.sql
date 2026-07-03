
-- =========================================================
-- ENUMS
-- =========================================================
CREATE TYPE public.collaborator_status AS ENUM ('pending','accepted','declined','revoked');
CREATE TYPE public.collaborator_role AS ENUM ('helper','co_owner');
CREATE TYPE public.contribution_kind AS ENUM ('self_logged','requested','assigned');
CREATE TYPE public.contribution_status AS ENUM ('claimed','acknowledged','disputed','approved');
CREATE TYPE public.evidence_kind AS ENUM ('file','image','screenshot','chat','report','link');
CREATE TYPE public.approval_decision AS ENUM ('approved','rejected','needs_review');
CREATE TYPE public.dispute_status AS ENUM ('open','resolved','dismissed');

-- =========================================================
-- TASKS: add approval/lock columns
-- =========================================================
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS requires_approval BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS locked_at TIMESTAMPTZ;

-- =========================================================
-- TASK_COLLABORATORS
-- =========================================================
CREATE TABLE public.task_collaborators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invited_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status public.collaborator_status NOT NULL DEFAULT 'pending',
  role public.collaborator_role NOT NULL DEFAULT 'helper',
  contribution_pct NUMERIC(5,2),
  message TEXT,
  invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (task_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_collaborators TO authenticated;
GRANT ALL ON public.task_collaborators TO service_role;
ALTER TABLE public.task_collaborators ENABLE ROW LEVEL SECURITY;

CREATE POLICY "view collaborators for visible tasks"
  ON public.task_collaborators FOR SELECT TO authenticated
  USING (public.can_see_task(auth.uid(), task_id));

CREATE POLICY "invite collaborators if can see task"
  ON public.task_collaborators FOR INSERT TO authenticated
  WITH CHECK (
    public.can_see_task(auth.uid(), task_id)
    AND invited_by = auth.uid()
  );

CREATE POLICY "respond to own invite or admin manage"
  ON public.task_collaborators FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    OR invited_by = auth.uid()
    OR public.is_admin(auth.uid())
  )
  WITH CHECK (
    user_id = auth.uid()
    OR invited_by = auth.uid()
    OR public.is_admin(auth.uid())
  );

CREATE POLICY "delete collaborator: inviter or admin"
  ON public.task_collaborators FOR DELETE TO authenticated
  USING (invited_by = auth.uid() OR public.is_admin(auth.uid()));

CREATE TRIGGER trg_collab_updated
  BEFORE UPDATE ON public.task_collaborators
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE INDEX idx_collab_task ON public.task_collaborators(task_id);
CREATE INDEX idx_collab_user ON public.task_collaborators(user_id);
CREATE INDEX idx_collab_pending ON public.task_collaborators(user_id) WHERE status = 'pending';

-- =========================================================
-- TASK_CONTRIBUTIONS  (immutable)
-- =========================================================
CREATE TABLE public.task_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  contributor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  note TEXT NOT NULL,
  kind public.contribution_kind NOT NULL DEFAULT 'self_logged',
  hours_spent NUMERIC(6,2),
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  status public.contribution_status NOT NULL DEFAULT 'claimed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.task_contributions TO authenticated;
GRANT ALL ON public.task_contributions TO service_role;
ALTER TABLE public.task_contributions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "view contributions for visible tasks"
  ON public.task_contributions FOR SELECT TO authenticated
  USING (public.can_see_task(auth.uid(), task_id));

CREATE POLICY "log own contribution if can see task"
  ON public.task_contributions FOR INSERT TO authenticated
  WITH CHECK (
    contributor_id = auth.uid()
    AND public.can_see_task(auth.uid(), task_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.locked_at IS NOT NULL
    )
  );

-- Admin-only delete (no update at all = immutable)
CREATE POLICY "admin delete contribution"
  ON public.task_contributions FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE INDEX idx_contrib_task ON public.task_contributions(task_id);
CREATE INDEX idx_contrib_user ON public.task_contributions(contributor_id);

-- =========================================================
-- TASK_EVIDENCE  (immutable)
-- =========================================================
CREATE TABLE public.task_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  contribution_id UUID REFERENCES public.task_contributions(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind public.evidence_kind NOT NULL DEFAULT 'file',
  file_path TEXT,
  file_name TEXT,
  mime_type TEXT,
  size_bytes BIGINT,
  external_url TEXT,
  sha256 TEXT,
  caption TEXT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (file_path IS NOT NULL OR external_url IS NOT NULL)
);
GRANT SELECT, INSERT ON public.task_evidence TO authenticated;
GRANT ALL ON public.task_evidence TO service_role;
ALTER TABLE public.task_evidence ENABLE ROW LEVEL SECURITY;

CREATE POLICY "view evidence for visible tasks"
  ON public.task_evidence FOR SELECT TO authenticated
  USING (public.can_see_task(auth.uid(), task_id));

CREATE POLICY "upload evidence if can see task"
  ON public.task_evidence FOR INSERT TO authenticated
  WITH CHECK (
    uploaded_by = auth.uid()
    AND public.can_see_task(auth.uid(), task_id)
    AND NOT EXISTS (
      SELECT 1 FROM public.tasks t WHERE t.id = task_id AND t.locked_at IS NOT NULL
    )
  );

CREATE POLICY "admin delete evidence"
  ON public.task_evidence FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE INDEX idx_evidence_task ON public.task_evidence(task_id);
CREATE INDEX idx_evidence_contrib ON public.task_evidence(contribution_id);

-- =========================================================
-- TASK_APPROVALS
-- =========================================================
CREATE TABLE public.task_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  approver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  decision public.approval_decision NOT NULL,
  notes TEXT,
  final_contributions JSONB NOT NULL DEFAULT '{}'::jsonb, -- {user_id: pct}
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.task_approvals TO authenticated;
GRANT ALL ON public.task_approvals TO service_role;
ALTER TABLE public.task_approvals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "view approvals for visible tasks"
  ON public.task_approvals FOR SELECT TO authenticated
  USING (public.can_see_task(auth.uid(), task_id));

CREATE POLICY "approve if admin or dept manager"
  ON public.task_approvals FOR INSERT TO authenticated
  WITH CHECK (
    approver_id = auth.uid()
    AND (
      public.is_admin(auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.tasks t
        WHERE t.id = task_id
          AND public.is_dept_manager(auth.uid(), t.department_id)
      )
    )
  );

CREATE INDEX idx_approval_task ON public.task_approvals(task_id);

-- =========================================================
-- TASK_DISPUTES
-- =========================================================
CREATE TABLE public.task_disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  raised_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  against_user UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  evidence_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  status public.dispute_status NOT NULL DEFAULT 'open',
  resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);
GRANT SELECT, INSERT, UPDATE ON public.task_disputes TO authenticated;
GRANT ALL ON public.task_disputes TO service_role;
ALTER TABLE public.task_disputes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "view disputes for visible tasks"
  ON public.task_disputes FOR SELECT TO authenticated
  USING (public.can_see_task(auth.uid(), task_id));

CREATE POLICY "raise dispute if can see task"
  ON public.task_disputes FOR INSERT TO authenticated
  WITH CHECK (raised_by = auth.uid() AND public.can_see_task(auth.uid(), task_id));

CREATE POLICY "resolve dispute: admin or dept manager"
  ON public.task_disputes FOR UPDATE TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_id AND public.is_dept_manager(auth.uid(), t.department_id)
    )
  )
  WITH CHECK (
    public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_id AND public.is_dept_manager(auth.uid(), t.department_id)
    )
  );

CREATE INDEX idx_dispute_task ON public.task_disputes(task_id);

-- =========================================================
-- TRIGGERS: activity audit + lock on approval
-- =========================================================
CREATE OR REPLACE FUNCTION public.contributions_audit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
  VALUES (NEW.task_id, NEW.contributor_id, 'contribution_logged', NEW.id::TEXT);
  RETURN NEW;
END $$;
CREATE TRIGGER trg_contrib_audit
  AFTER INSERT ON public.task_contributions
  FOR EACH ROW EXECUTE FUNCTION public.contributions_audit();

CREATE OR REPLACE FUNCTION public.evidence_audit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
  VALUES (NEW.task_id, NEW.uploaded_by, 'evidence_added', COALESCE(NEW.file_name, NEW.external_url));
  RETURN NEW;
END $$;
CREATE TRIGGER trg_evidence_audit
  AFTER INSERT ON public.task_evidence
  FOR EACH ROW EXECUTE FUNCTION public.evidence_audit();

CREATE OR REPLACE FUNCTION public.approval_apply()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.decision = 'approved' THEN
    UPDATE public.tasks
       SET approved_at = NEW.decided_at,
           approved_by = NEW.approver_id,
           locked_at = NEW.decided_at,
           status = 'done'
     WHERE id = NEW.task_id;
  END IF;
  INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
  VALUES (NEW.task_id, NEW.approver_id, 'approval_' || NEW.decision::TEXT, NEW.id::TEXT);
  RETURN NEW;
END $$;
CREATE TRIGGER trg_approval_apply
  AFTER INSERT ON public.task_approvals
  FOR EACH ROW EXECUTE FUNCTION public.approval_apply();

-- =========================================================
-- CONTRIBUTION LEDGER (view) — yearly per-user summary
-- =========================================================
CREATE OR REPLACE VIEW public.contribution_ledger
WITH (security_invoker = true) AS
WITH owned AS (
  SELECT assignee_id AS user_id,
         EXTRACT(YEAR FROM created_at)::INT AS year,
         COUNT(*) AS tasks_owned,
         COUNT(*) FILTER (WHERE status = 'done') AS tasks_owned_done
    FROM public.tasks
   WHERE assignee_id IS NOT NULL
   GROUP BY assignee_id, EXTRACT(YEAR FROM created_at)
),
contrib AS (
  SELECT c.contributor_id AS user_id,
         EXTRACT(YEAR FROM c.created_at)::INT AS year,
         COUNT(DISTINCT c.task_id) AS tasks_contributed,
         COALESCE(SUM(c.hours_spent),0) AS total_hours,
         COUNT(DISTINCT c.task_id) FILTER (
           WHERE NOT EXISTS (
             SELECT 1 FROM public.tasks t
              WHERE t.id = c.task_id AND t.assignee_id = c.contributor_id
           )
         ) AS hidden_contributions
    FROM public.task_contributions c
   GROUP BY c.contributor_id, EXTRACT(YEAR FROM c.created_at)
)
SELECT COALESCE(o.user_id, c.user_id) AS user_id,
       COALESCE(o.year, c.year) AS year,
       COALESCE(o.tasks_owned, 0) AS tasks_owned,
       COALESCE(o.tasks_owned_done, 0) AS tasks_owned_done,
       COALESCE(c.tasks_contributed, 0) AS tasks_contributed,
       COALESCE(c.total_hours, 0) AS total_hours,
       COALESCE(c.hidden_contributions, 0) AS hidden_contributions,
       (COALESCE(o.tasks_owned_done,0) * 10
        + COALESCE(c.tasks_contributed,0) * 6
        + COALESCE(c.hidden_contributions,0) * 4) AS score
  FROM owned o
  FULL OUTER JOIN contrib c
    ON o.user_id = c.user_id AND o.year = c.year;

GRANT SELECT ON public.contribution_ledger TO authenticated;

-- =========================================================
-- STORAGE POLICIES for bucket 'task-evidence'
-- Object name convention: <task_id>/<filename>
-- =========================================================
CREATE POLICY "task-evidence read if can see task"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'task-evidence'
    AND public.can_see_task(auth.uid(), (split_part(name, '/', 1))::uuid)
  );

CREATE POLICY "task-evidence upload if can see task"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'task-evidence'
    AND public.can_see_task(auth.uid(), (split_part(name, '/', 1))::uuid)
  );

CREATE POLICY "task-evidence delete admin only"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'task-evidence' AND public.is_admin(auth.uid()));
