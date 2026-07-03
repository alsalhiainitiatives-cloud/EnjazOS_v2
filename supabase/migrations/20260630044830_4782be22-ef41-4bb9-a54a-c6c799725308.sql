
-- =========================================================
-- ENUMS
-- =========================================================
CREATE TYPE public.task_status AS ENUM ('todo','in_progress','in_review','done','cancelled');
CREATE TYPE public.task_priority AS ENUM ('low','medium','high','urgent');
CREATE TYPE public.task_activity_kind AS ENUM ('created','status_changed','assigned','priority_changed','due_changed','completed','reopened','commented');

-- =========================================================
-- TASKS
-- =========================================================
CREATE TABLE public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  status public.task_status NOT NULL DEFAULT 'todo',
  priority public.task_priority NOT NULL DEFAULT 'medium',
  progress SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  assignee_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  due_date TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_tasks_assignee ON public.tasks(assignee_id);
CREATE INDEX idx_tasks_creator ON public.tasks(created_by);
CREATE INDEX idx_tasks_department ON public.tasks(department_id);
CREATE INDEX idx_tasks_status ON public.tasks(status);
CREATE INDEX idx_tasks_due ON public.tasks(due_date);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tasks TO authenticated;
GRANT ALL ON public.tasks TO service_role;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

-- helper: is the current user a manager of the given department?
CREATE OR REPLACE FUNCTION public.is_dept_manager(_user_id UUID, _dept_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = _user_id
      AND ur.role = 'manager'
      AND p.department_id = _dept_id
  );
$$;

CREATE POLICY "tasks_select" ON public.tasks
  FOR SELECT TO authenticated
  USING (
    assignee_id = auth.uid()
    OR created_by = auth.uid()
    OR public.is_admin(auth.uid())
    OR public.is_dept_manager(auth.uid(), department_id)
  );

CREATE POLICY "tasks_insert" ON public.tasks
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "tasks_update" ON public.tasks
  FOR UPDATE TO authenticated
  USING (
    assignee_id = auth.uid()
    OR created_by = auth.uid()
    OR public.is_admin(auth.uid())
    OR public.is_dept_manager(auth.uid(), department_id)
  );

CREATE POLICY "tasks_delete" ON public.tasks
  FOR DELETE TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR created_by = auth.uid()
  );

-- =========================================================
-- TASK COMMENTS
-- =========================================================
CREATE TABLE public.task_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_task_comments_task ON public.task_comments(task_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_comments TO authenticated;
GRANT ALL ON public.task_comments TO service_role;
ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;

-- helper: can the current user see this task?
CREATE OR REPLACE FUNCTION public.can_see_task(_user_id UUID, _task_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tasks t
    WHERE t.id = _task_id
      AND (
        t.assignee_id = _user_id
        OR t.created_by = _user_id
        OR public.is_admin(_user_id)
        OR public.is_dept_manager(_user_id, t.department_id)
      )
  );
$$;

CREATE POLICY "comments_select" ON public.task_comments
  FOR SELECT TO authenticated
  USING (public.can_see_task(auth.uid(), task_id));

CREATE POLICY "comments_insert" ON public.task_comments
  FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND public.can_see_task(auth.uid(), task_id));

CREATE POLICY "comments_update" ON public.task_comments
  FOR UPDATE TO authenticated
  USING (author_id = auth.uid());

CREATE POLICY "comments_delete" ON public.task_comments
  FOR DELETE TO authenticated
  USING (author_id = auth.uid() OR public.is_admin(auth.uid()));

-- =========================================================
-- TASK ACTIVITY (audit log)
-- =========================================================
CREATE TABLE public.task_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  kind public.task_activity_kind NOT NULL,
  from_value TEXT,
  to_value TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_task_activity_task ON public.task_activity(task_id, created_at DESC);

GRANT SELECT ON public.task_activity TO authenticated;
GRANT ALL ON public.task_activity TO service_role;
ALTER TABLE public.task_activity ENABLE ROW LEVEL SECURITY;

CREATE POLICY "activity_select" ON public.task_activity
  FOR SELECT TO authenticated
  USING (public.can_see_task(auth.uid(), task_id));

-- =========================================================
-- TRIGGERS
-- =========================================================
CREATE OR REPLACE FUNCTION public.tasks_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  IF NEW.status = 'done' AND (OLD.status IS DISTINCT FROM 'done') THEN
    NEW.completed_at = COALESCE(NEW.completed_at, now());
    NEW.progress = 100;
  ELSIF NEW.status <> 'done' AND OLD.status = 'done' THEN
    NEW.completed_at = NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.tasks_set_updated_at();

CREATE OR REPLACE FUNCTION public.tasks_audit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
    VALUES (NEW.id, NEW.created_by, 'created', NEW.status::TEXT);
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.task_activity(task_id, actor_id, kind, from_value, to_value)
    VALUES (NEW.id, auth.uid(), 'status_changed', OLD.status::TEXT, NEW.status::TEXT);
    IF NEW.status = 'done' THEN
      INSERT INTO public.task_activity(task_id, actor_id, kind) VALUES (NEW.id, auth.uid(), 'completed');
    ELSIF OLD.status = 'done' THEN
      INSERT INTO public.task_activity(task_id, actor_id, kind) VALUES (NEW.id, auth.uid(), 'reopened');
    END IF;
  END IF;

  IF NEW.assignee_id IS DISTINCT FROM OLD.assignee_id THEN
    INSERT INTO public.task_activity(task_id, actor_id, kind, from_value, to_value)
    VALUES (NEW.id, auth.uid(), 'assigned', OLD.assignee_id::TEXT, NEW.assignee_id::TEXT);
  END IF;

  IF NEW.priority IS DISTINCT FROM OLD.priority THEN
    INSERT INTO public.task_activity(task_id, actor_id, kind, from_value, to_value)
    VALUES (NEW.id, auth.uid(), 'priority_changed', OLD.priority::TEXT, NEW.priority::TEXT);
  END IF;

  IF NEW.due_date IS DISTINCT FROM OLD.due_date THEN
    INSERT INTO public.task_activity(task_id, actor_id, kind, from_value, to_value)
    VALUES (NEW.id, auth.uid(), 'due_changed', OLD.due_date::TEXT, NEW.due_date::TEXT);
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tasks_audit_ins
  AFTER INSERT ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.tasks_audit();

CREATE TRIGGER trg_tasks_audit_upd
  AFTER UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.tasks_audit();

CREATE OR REPLACE FUNCTION public.task_comments_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

CREATE TRIGGER trg_task_comments_updated_at
  BEFORE UPDATE ON public.task_comments
  FOR EACH ROW EXECUTE FUNCTION public.task_comments_set_updated_at();

CREATE OR REPLACE FUNCTION public.task_comments_audit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.task_activity(task_id, actor_id, kind)
  VALUES (NEW.task_id, NEW.author_id, 'commented');
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_task_comments_audit
  AFTER INSERT ON public.task_comments
  FOR EACH ROW EXECUTE FUNCTION public.task_comments_audit();
