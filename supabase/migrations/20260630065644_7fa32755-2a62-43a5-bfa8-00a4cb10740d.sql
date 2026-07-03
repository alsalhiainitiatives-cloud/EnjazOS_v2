
CREATE OR REPLACE FUNCTION public.can_see_task(_user_id uuid, _task_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tasks t
    WHERE t.id = _task_id
      AND (
        t.assignee_id = _user_id
        OR t.created_by = _user_id
        OR public.is_admin(_user_id)
        OR public.is_dept_manager(_user_id, t.department_id)
        OR EXISTS (
          SELECT 1 FROM public.task_collaborators c
          WHERE c.task_id = _task_id
            AND c.user_id = _user_id
            AND c.status IN ('pending','accepted')
        )
      )
  );
$$;

DROP POLICY IF EXISTS "tasks_select" ON public.tasks;
CREATE POLICY "tasks_select" ON public.tasks
  FOR SELECT USING (public.can_see_task(auth.uid(), id));
