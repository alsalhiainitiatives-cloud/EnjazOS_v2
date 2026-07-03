CREATE OR REPLACE FUNCTION public.approval_apply()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
  VALUES (NEW.task_id, NEW.approver_id, ('approval_' || NEW.decision::TEXT)::public.task_activity_kind, NEW.id::TEXT);
  RETURN NEW;
END
$$;