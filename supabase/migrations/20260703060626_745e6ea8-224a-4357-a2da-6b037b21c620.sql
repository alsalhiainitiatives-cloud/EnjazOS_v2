
-- 1) Contribution completion flag for the To-Do list
ALTER TABLE public.task_contributions
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- 2) Weighted progress recomputation
CREATE OR REPLACE FUNCTION public.recalc_task_progress(_task_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sub_total INT := 0;
  sub_done  INT := 0;
  con_total INT := 0;
  con_done  INT := 0;
  total     INT := 0;
  done      INT := 0;
  pct       INT := 0;
  cur_status public.task_status;
BEGIN
  IF _task_id IS NULL THEN RETURN; END IF;

  SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'done')
    INTO sub_total, sub_done
    FROM public.tasks WHERE parent_task_id = _task_id;

  SELECT COUNT(*), COUNT(*) FILTER (WHERE completed_at IS NOT NULL)
    INTO con_total, con_done
    FROM public.task_contributions
    WHERE task_id = _task_id AND status = 'approved';

  total := sub_total + con_total;
  done  := sub_done + con_done;

  IF total = 0 THEN RETURN; END IF;

  pct := LEAST(100, GREATEST(0, ROUND(done * 100.0 / total)::int));

  SELECT status INTO cur_status FROM public.tasks WHERE id = _task_id;
  IF cur_status IN ('done','cancelled') THEN
    UPDATE public.tasks SET progress = pct WHERE id = _task_id AND progress IS DISTINCT FROM pct;
    RETURN;
  END IF;

  IF pct = 100 THEN
    UPDATE public.tasks
       SET progress = 100,
           status = 'in_review'
     WHERE id = _task_id AND (progress IS DISTINCT FROM 100 OR status <> 'in_review');
  ELSE
    UPDATE public.tasks SET progress = pct WHERE id = _task_id AND progress IS DISTINCT FROM pct;
  END IF;
END $$;

-- 3) Trigger dispatchers
CREATE OR REPLACE FUNCTION public.tg_recalc_from_subtask()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.parent_task_id IS NOT NULL THEN PERFORM public.recalc_task_progress(OLD.parent_task_id); END IF;
    RETURN OLD;
  END IF;
  IF NEW.parent_task_id IS NOT NULL THEN PERFORM public.recalc_task_progress(NEW.parent_task_id); END IF;
  IF TG_OP='UPDATE' AND OLD.parent_task_id IS NOT NULL AND OLD.parent_task_id IS DISTINCT FROM NEW.parent_task_id THEN
    PERFORM public.recalc_task_progress(OLD.parent_task_id);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_recalc_from_subtask ON public.tasks;
CREATE TRIGGER trg_recalc_from_subtask
AFTER INSERT OR UPDATE OF status, parent_task_id OR DELETE ON public.tasks
FOR EACH ROW EXECUTE FUNCTION public.tg_recalc_from_subtask();

CREATE OR REPLACE FUNCTION public.tg_recalc_from_contribution()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.recalc_task_progress(OLD.task_id); RETURN OLD;
  END IF;
  PERFORM public.recalc_task_progress(NEW.task_id);
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_recalc_from_contribution ON public.task_contributions;
CREATE TRIGGER trg_recalc_from_contribution
AFTER INSERT OR UPDATE OR DELETE ON public.task_contributions
FOR EACH ROW EXECUTE FUNCTION public.tg_recalc_from_contribution();

-- 4) Allow contributors to toggle their own completed_at
DROP POLICY IF EXISTS "contribution_toggle_own" ON public.task_contributions;
CREATE POLICY "contribution_toggle_own" ON public.task_contributions
  FOR UPDATE TO authenticated
  USING (auth.uid() = contributor_id)
  WITH CHECK (auth.uid() = contributor_id);

-- 5) Storage policies for user avatars (private bucket, path = <uid>/...)
DROP POLICY IF EXISTS "avatars_read_auth" ON storage.objects;
CREATE POLICY "avatars_read_auth" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "avatars_insert_own" ON storage.objects;
CREATE POLICY "avatars_insert_own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = split_part(name, '/', 1));

DROP POLICY IF EXISTS "avatars_update_own" ON storage.objects;
CREATE POLICY "avatars_update_own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND auth.uid()::text = split_part(name, '/', 1))
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = split_part(name, '/', 1));

DROP POLICY IF EXISTS "avatars_delete_own" ON storage.objects;
CREATE POLICY "avatars_delete_own" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND auth.uid()::text = split_part(name, '/', 1));
