-- ============================================================================
-- EnjazOS Hardening & Fixes (Claude audit — Sprint 1)
-- 1. Remove hard-coded super-admin bootstrap email from handle_new_user()
-- 2. Grant column-level UPDATE on task_contributions (checklist toggle was
--    silently failing: policy existed but table GRANT lacked UPDATE)
-- 3. Deferred contribution notification: notify on submission, not on insert,
--    so attachments finish uploading before the task owner is pinged
-- 4. Progress recalc: reset parent progress when the LAST subtask /
--    contribution is deleted (previously left stale progress frozen)
-- 5. Performance indexes for dashboard & report scans
-- 6. Motivation engine foundation: points_ledger + award triggers +
--    leaderboard view (نقاط حفظ الحق)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) handle_new_user: no more hard-coded bootstrap email.
--    Every new signup gets 'employee'. Super-admin is granted explicitly via
--    the admin panel / user_roles (existing super_admin rows are untouched).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name_ar, full_name_en, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name_ar', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'full_name_en', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'employee')
    ON CONFLICT DO NOTHING;

  RETURN NEW;
END; $$;

-- ----------------------------------------------------------------------------
-- 2) Deferred-submission column (must exist before the GRANT below) +
--    column-level UPDATE grant for contributors.
--    RLS policy "contribution_toggle_own" already restricts rows to the
--    contributor; the table-level GRANT was missing, so every toggle failed
--    with "permission denied".
-- ----------------------------------------------------------------------------
ALTER TABLE public.task_contributions
  ADD COLUMN IF NOT EXISTS submitted BOOLEAN NOT NULL DEFAULT TRUE;

GRANT UPDATE (completed_at, note, hours_spent, started_at, ended_at, submitted)
  ON public.task_contributions TO authenticated;

-- ----------------------------------------------------------------------------
-- 3) Deferred contribution notification.
--    submitted defaults TRUE so any legacy insert path keeps its old
--    behaviour; the app now inserts submitted=false, uploads all evidence,
--    then flips submitted=true — which is when the owner is notified.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_new_contribution()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  owner_id UUID; t_title TEXT;
BEGIN
  -- Notify only when the contribution becomes visible/submitted:
  --   INSERT with submitted = true (legacy paths), or
  --   UPDATE flipping submitted false -> true (new upload-first flow).
  IF TG_OP = 'INSERT' AND NOT NEW.submitted THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NOT (NEW.submitted AND NOT OLD.submitted) THEN
    RETURN NEW;
  END IF;

  SELECT created_by, title INTO owner_id, t_title FROM public.tasks WHERE id = NEW.task_id;
  PERFORM public.create_notification(
    owner_id, NEW.contributor_id, 'contribution_logged',
    NEW.task_id, NEW.id,
    'تم تسجيل مساهمة جديدة', t_title, '/tasks'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_contribution ON public.task_contributions;
CREATE TRIGGER trg_notify_contribution
  AFTER INSERT OR UPDATE OF submitted ON public.task_contributions
  FOR EACH ROW EXECUTE FUNCTION public.notify_new_contribution();

-- ----------------------------------------------------------------------------
-- 4) Progress recalc: fix the stale-progress-on-empty case.
--    recalc_task_progress early-returns when total = 0 (correct for tasks
--    that use manual progress). But when the LAST checklist item is DELETED,
--    the parent should fall back to 0 instead of freezing at its old value.
--    We only reset on the DELETE path so manually-set progress on tasks that
--    never had checklist items is preserved.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recalc_or_reset_progress(_task_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  remaining INT;
  cur_status public.task_status;
BEGIN
  IF _task_id IS NULL THEN RETURN; END IF;

  SELECT
    (SELECT COUNT(*) FROM public.tasks WHERE parent_task_id = _task_id)
    + (SELECT COUNT(*) FROM public.task_contributions
        WHERE task_id = _task_id AND status = 'approved')
  INTO remaining;

  IF remaining = 0 THEN
    SELECT status INTO cur_status FROM public.tasks WHERE id = _task_id;
    IF cur_status NOT IN ('done','cancelled') THEN
      UPDATE public.tasks SET progress = 0
        WHERE id = _task_id AND progress IS DISTINCT FROM 0;
    END IF;
  ELSE
    PERFORM public.recalc_task_progress(_task_id);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.tg_recalc_from_subtask()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.parent_task_id IS NOT NULL THEN PERFORM public.recalc_or_reset_progress(OLD.parent_task_id); END IF;
    RETURN OLD;
  END IF;
  IF NEW.parent_task_id IS NOT NULL THEN PERFORM public.recalc_task_progress(NEW.parent_task_id); END IF;
  IF TG_OP='UPDATE' AND OLD.parent_task_id IS NOT NULL AND OLD.parent_task_id IS DISTINCT FROM NEW.parent_task_id THEN
    PERFORM public.recalc_or_reset_progress(OLD.parent_task_id);
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.tg_recalc_from_contribution()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalc_or_reset_progress(OLD.task_id); RETURN OLD;
  END IF;
  PERFORM public.recalc_task_progress(NEW.task_id);
  RETURN NEW;
END $$;

REVOKE EXECUTE ON FUNCTION public.recalc_or_reset_progress(uuid) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5) Performance indexes (dashboards & reports scan these constantly)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_tasks_department_status ON public.tasks(department_id, status);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee_status   ON public.tasks(assignee_id, status);
CREATE INDEX IF NOT EXISTS idx_tasks_parent            ON public.tasks(parent_task_id) WHERE parent_task_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tasks_due               ON public.tasks(due_date) WHERE due_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_contrib_task            ON public.task_contributions(task_id);
CREATE INDEX IF NOT EXISTS idx_contrib_contributor_at  ON public.task_contributions(contributor_id, created_at);
CREATE INDEX IF NOT EXISTS idx_evidence_task           ON public.task_evidence(task_id);
CREATE INDEX IF NOT EXISTS idx_collab_task             ON public.task_collaborators(task_id);
CREATE INDEX IF NOT EXISTS idx_collab_user_status      ON public.task_collaborators(user_id, status);

-- ----------------------------------------------------------------------------
-- 6) Motivation engine foundation (محرك التحفيز — نقاط حفظ الحق)
--    Points are ONLY ever written by security-definer triggers on
--    approval-gated events, so the system cannot be gamed by self-logging.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.points_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  points INT NOT NULL,
  reason TEXT NOT NULL,              -- 'contribution_approved' | 'claim_approved' | 'task_done' | 'task_done_on_time'
  ref_table TEXT,
  ref_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (reason, ref_table, ref_id) -- idempotency: one award per event
);
GRANT SELECT ON public.points_ledger TO authenticated;
GRANT ALL ON public.points_ledger TO service_role;
ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "points_read_own_or_admin" ON public.points_ledger;
CREATE POLICY "points_read_own_or_admin" ON public.points_ledger
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin(auth.uid()));
-- No INSERT/UPDATE/DELETE policies for authenticated: writes happen only
-- inside SECURITY DEFINER trigger functions below.

CREATE OR REPLACE FUNCTION public.award_points(_user_id uuid, _points int, _reason text, _ref_table text, _ref_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _user_id IS NULL OR _points IS NULL OR _points = 0 THEN RETURN; END IF;
  INSERT INTO public.points_ledger (user_id, points, reason, ref_table, ref_id)
  VALUES (_user_id, _points, _reason, _ref_table, _ref_id)
  ON CONFLICT (reason, ref_table, ref_id) DO NOTHING;
END $$;
REVOKE EXECUTE ON FUNCTION public.award_points(uuid,int,text,text,uuid) FROM PUBLIC, anon, authenticated;

-- +10 when a contribution is approved (peer support / hidden contribution)
CREATE OR REPLACE FUNCTION public.tg_points_contribution()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'approved' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'approved') THEN
    PERFORM public.award_points(NEW.contributor_id, 10, 'contribution_approved', 'task_contributions', NEW.id);
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_points_contribution ON public.task_contributions;
CREATE TRIGGER trg_points_contribution
  AFTER INSERT OR UPDATE OF status ON public.task_contributions
  FOR EACH ROW EXECUTE FUNCTION public.tg_points_contribution();

-- +15 when a right-preservation claim is approved (حفظ الحق)
CREATE OR REPLACE FUNCTION public.tg_points_claim()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'approved' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'approved') THEN
    PERFORM public.award_points(NEW.claimant_id, 15, 'claim_approved', 'task_contribution_claims', NEW.id);
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_points_claim ON public.task_contribution_claims;
CREATE TRIGGER trg_points_claim
  AFTER UPDATE OF status ON public.task_contribution_claims
  FOR EACH ROW EXECUTE FUNCTION public.tg_points_claim();

-- +20 for the assignee when a task is completed; +10 bonus if on time
CREATE OR REPLACE FUNCTION public.tg_points_task_done()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'done' AND OLD.status IS DISTINCT FROM 'done' AND NEW.assignee_id IS NOT NULL THEN
    PERFORM public.award_points(NEW.assignee_id, 20, 'task_done', 'tasks', NEW.id);
    IF NEW.due_date IS NOT NULL AND NEW.completed_at IS NOT NULL AND NEW.completed_at <= NEW.due_date THEN
      PERFORM public.award_points(NEW.assignee_id, 10, 'task_done_on_time', 'tasks', NEW.id);
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_points_task_done ON public.tasks;
CREATE TRIGGER trg_points_task_done
  AFTER UPDATE OF status ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.tg_points_task_done();

-- Leaderboard view (respects points_ledger RLS through security_invoker)
CREATE OR REPLACE VIEW public.points_leaderboard
WITH (security_invoker = true) AS
SELECT
  pl.user_id,
  p.full_name_ar,
  p.full_name_en,
  p.department_id,
  SUM(pl.points)::int AS total_points,
  SUM(pl.points) FILTER (WHERE pl.created_at >= date_trunc('month', now()))::int AS month_points,
  COUNT(*) FILTER (WHERE pl.reason = 'contribution_approved')::int AS approved_contributions,
  COUNT(*) FILTER (WHERE pl.reason = 'claim_approved')::int AS approved_claims
FROM public.points_ledger pl
JOIN public.profiles p ON p.id = pl.user_id
GROUP BY pl.user_id, p.full_name_ar, p.full_name_en, p.department_id;
GRANT SELECT ON public.points_leaderboard TO authenticated;

CREATE INDEX IF NOT EXISTS idx_points_user_at ON public.points_ledger(user_id, created_at);

-- ----------------------------------------------------------------------------
-- 7) FIX: notify_task_closure referenced task_contributions.share_pct,
--    a column that does not exist — so closing a task (done / cancelled /
--    revision_requested) crashed the whole UPDATE. Same root cause the
--    2026-07-02 migration fixed in notify_claim_decision; this function
--    was missed. The contributor's approved share actually lives in
--    task_collaborators.contribution_pct.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_task_closure()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid UUID; share NUMERIC; status_label TEXT; msg TEXT;
BEGIN
  IF NEW.status = OLD.status THEN RETURN NEW; END IF;
  IF NEW.status NOT IN ('done','cancelled','revision_requested') THEN RETURN NEW; END IF;
  status_label := CASE NEW.status
    WHEN 'done' THEN 'معتمدة ومقفلة'
    WHEN 'cancelled' THEN 'مرفوضة'
    WHEN 'revision_requested' THEN 'طلب تعديل'
  END;
  FOR uid IN
    SELECT DISTINCT u FROM (
      SELECT NEW.assignee_id AS u
      UNION SELECT NEW.created_by
      UNION SELECT user_id FROM public.task_collaborators WHERE task_id = NEW.id AND status = 'accepted'
      UNION SELECT contributor_id FROM public.task_contributions WHERE task_id = NEW.id
    ) s WHERE u IS NOT NULL
  LOOP
    SELECT COALESCE(SUM(contribution_pct), 0) INTO share
      FROM public.task_collaborators
      WHERE task_id = NEW.id AND user_id = uid AND status = 'accepted';
    msg := NEW.title || ' — ' || status_label ||
           CASE WHEN share > 0 THEN ' — نسبتك: ' || share::TEXT || '%' ELSE '' END;
    PERFORM public.create_notification(uid, auth.uid(),
      CASE NEW.status
        WHEN 'done' THEN 'task_closed_approved'
        WHEN 'cancelled' THEN 'task_closed_rejected'
        WHEN 'revision_requested' THEN 'task_revision_requested'
      END,
      NEW.id, NEW.id, 'تحديث حالة مهمة: ' || status_label, msg, '/tasks');
  END LOOP;
  RETURN NEW;
END; $$;

-- RPC: aggregated leaderboard visible to every authenticated member.
-- SECURITY DEFINER on purpose: employees may see aggregate standings
-- (names + points) for morale, but NOT each other's raw ledger rows.
CREATE OR REPLACE FUNCTION public.get_points_leaderboard(_department_id uuid DEFAULT NULL, _limit int DEFAULT 10)
RETURNS TABLE (
  user_id uuid,
  full_name_ar text,
  full_name_en text,
  avatar_url text,
  department_id uuid,
  total_points int,
  month_points int
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    pl.user_id,
    p.full_name_ar,
    p.full_name_en,
    p.avatar_url,
    p.department_id,
    SUM(pl.points)::int AS total_points,
    COALESCE(SUM(pl.points) FILTER (WHERE pl.created_at >= date_trunc('month', now())), 0)::int AS month_points
  FROM public.points_ledger pl
  JOIN public.profiles p ON p.id = pl.user_id
  WHERE (_department_id IS NULL OR p.department_id = _department_id)
  GROUP BY pl.user_id, p.full_name_ar, p.full_name_en, p.avatar_url, p.department_id
  ORDER BY SUM(pl.points) DESC
  LIMIT LEAST(GREATEST(COALESCE(_limit, 10), 1), 50);
$$;
REVOKE EXECUTE ON FUNCTION public.get_points_leaderboard(uuid, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_points_leaderboard(uuid, int) TO authenticated;
