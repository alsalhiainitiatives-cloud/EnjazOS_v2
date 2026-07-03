
-- 1) Fix collaborator visibility: invitee must see their own invite row
DROP POLICY IF EXISTS "view collaborators for visible tasks" ON public.task_collaborators;
CREATE POLICY "view own or visible task collaborators"
  ON public.task_collaborators FOR SELECT
  USING (
    user_id = auth.uid()
    OR invited_by = auth.uid()
    OR public.can_see_task(auth.uid(), task_id)
  );

-- 2) Expand can_see_task to include accepted collaborators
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
            AND c.status = 'accepted'
        )
      )
  );
$$;

-- 3) Notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,
  task_id UUID REFERENCES public.tasks(id) ON DELETE CASCADE,
  entity_id UUID,
  title TEXT NOT NULL,
  body TEXT,
  url TEXT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_user_all
  ON public.notifications(user_id, created_at DESC);

GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user reads own notifications"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "user updates own notifications"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "user deletes own notifications"
  ON public.notifications FOR DELETE
  USING (user_id = auth.uid());

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;

-- 4) Helper: insert a notification (bypasses RLS via SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.create_notification(
  _user_id UUID,
  _actor_id UUID,
  _kind TEXT,
  _task_id UUID,
  _entity_id UUID,
  _title TEXT,
  _body TEXT,
  _url TEXT
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  -- Skip self-notifications
  IF _user_id IS NULL OR _user_id = _actor_id THEN
    RETURN;
  END IF;
  INSERT INTO public.notifications(user_id, actor_id, kind, task_id, entity_id, title, body, url)
  VALUES (_user_id, _actor_id, _kind, _task_id, _entity_id, _title, _body, _url);
END;
$$;

-- 5) Trigger: collaborator invitations + responses
CREATE OR REPLACE FUNCTION public.notify_collaborator_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  t_title TEXT;
BEGIN
  SELECT title INTO t_title FROM public.tasks WHERE id = NEW.task_id;

  IF TG_OP = 'INSERT' THEN
    PERFORM public.create_notification(
      NEW.user_id, NEW.invited_by, 'collab_invited',
      NEW.task_id, NEW.id,
      'دعوة للمشاركة في مهمة', t_title, '/inbox'
    );
  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'accepted' THEN
      PERFORM public.create_notification(
        NEW.invited_by, NEW.user_id, 'collab_accepted',
        NEW.task_id, NEW.id,
        'تم قبول دعوة المشاركة', t_title, '/tasks'
      );
    ELSIF NEW.status = 'declined' THEN
      PERFORM public.create_notification(
        NEW.invited_by, NEW.user_id, 'collab_declined',
        NEW.task_id, NEW.id,
        'تم رفض دعوة المشاركة', t_title, '/tasks'
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_collab_ins ON public.task_collaborators;
CREATE TRIGGER trg_notify_collab_ins
  AFTER INSERT ON public.task_collaborators
  FOR EACH ROW EXECUTE FUNCTION public.notify_collaborator_change();

DROP TRIGGER IF EXISTS trg_notify_collab_upd ON public.task_collaborators;
CREATE TRIGGER trg_notify_collab_upd
  AFTER UPDATE ON public.task_collaborators
  FOR EACH ROW EXECUTE FUNCTION public.notify_collaborator_change();

-- 6) Trigger: task assignment + status changes (including subtasks)
CREATE OR REPLACE FUNCTION public.notify_task_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  is_sub BOOLEAN := NEW.parent_task_id IS NOT NULL;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.assignee_id IS NOT NULL THEN
      PERFORM public.create_notification(
        NEW.assignee_id, NEW.created_by,
        CASE WHEN is_sub THEN 'subtask_assigned' ELSE 'task_assigned' END,
        NEW.id, NEW.id,
        CASE WHEN is_sub THEN 'تم إسناد مهمة فرعية إليك' ELSE 'تم إسناد مهمة جديدة إليك' END,
        NEW.title, '/tasks'
      );
    END IF;
    -- Notify parent task owner when a subtask is added by someone else
    IF is_sub THEN
      DECLARE parent_owner UUID; parent_title TEXT;
      BEGIN
        SELECT created_by, title INTO parent_owner, parent_title FROM public.tasks WHERE id = NEW.parent_task_id;
        PERFORM public.create_notification(
          parent_owner, NEW.created_by, 'subtask_added',
          NEW.parent_task_id, NEW.id,
          'تمت إضافة مهمة فرعية', parent_title || ' — ' || NEW.title, '/tasks'
        );
      END;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.assignee_id IS DISTINCT FROM OLD.assignee_id AND NEW.assignee_id IS NOT NULL THEN
    PERFORM public.create_notification(
      NEW.assignee_id, auth.uid(),
      CASE WHEN is_sub THEN 'subtask_assigned' ELSE 'task_assigned' END,
      NEW.id, NEW.id,
      CASE WHEN is_sub THEN 'تم إسناد مهمة فرعية إليك' ELSE 'تم إسناد مهمة إليك' END,
      NEW.title, '/tasks'
    );
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    -- Notify the owner (creator) of the status change
    PERFORM public.create_notification(
      NEW.created_by, auth.uid(), 'task_status_changed',
      NEW.id, NEW.id,
      'تغيّرت حالة المهمة', NEW.title, '/tasks'
    );
    -- Also notify assignee if different from actor
    IF NEW.assignee_id IS NOT NULL AND NEW.assignee_id <> COALESCE(NEW.created_by, '00000000-0000-0000-0000-000000000000'::uuid) THEN
      PERFORM public.create_notification(
        NEW.assignee_id, auth.uid(), 'task_status_changed',
        NEW.id, NEW.id,
        'تغيّرت حالة المهمة', NEW.title, '/tasks'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_task_ins ON public.tasks;
CREATE TRIGGER trg_notify_task_ins
  AFTER INSERT ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.notify_task_change();

DROP TRIGGER IF EXISTS trg_notify_task_upd ON public.tasks;
CREATE TRIGGER trg_notify_task_upd
  AFTER UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.notify_task_change();

-- 7) Trigger: comments → notify owner, assignee, and accepted collaborators
CREATE OR REPLACE FUNCTION public.notify_new_comment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  t_row RECORD;
  uid UUID;
BEGIN
  SELECT id, title, created_by, assignee_id INTO t_row FROM public.tasks WHERE id = NEW.task_id;
  FOR uid IN
    SELECT DISTINCT u FROM (
      SELECT t_row.created_by AS u
      UNION SELECT t_row.assignee_id
      UNION SELECT user_id FROM public.task_collaborators
             WHERE task_id = NEW.task_id AND status = 'accepted'
    ) s WHERE u IS NOT NULL
  LOOP
    PERFORM public.create_notification(
      uid, NEW.author_id, 'comment_added',
      NEW.task_id, NEW.id,
      'تعليق جديد على مهمة', t_row.title, '/tasks'
    );
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_comment ON public.task_comments;
CREATE TRIGGER trg_notify_comment
  AFTER INSERT ON public.task_comments
  FOR EACH ROW EXECUTE FUNCTION public.notify_new_comment();

-- 8) Trigger: contribution logged → notify task owner
CREATE OR REPLACE FUNCTION public.notify_new_contribution()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  owner_id UUID; t_title TEXT;
BEGIN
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
  AFTER INSERT ON public.task_contributions
  FOR EACH ROW EXECUTE FUNCTION public.notify_new_contribution();

-- 9) Trigger: evidence added → notify task owner
CREATE OR REPLACE FUNCTION public.notify_new_evidence()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  owner_id UUID; t_title TEXT;
BEGIN
  SELECT created_by, title INTO owner_id, t_title FROM public.tasks WHERE id = NEW.task_id;
  PERFORM public.create_notification(
    owner_id, NEW.uploaded_by, 'evidence_added',
    NEW.task_id, NEW.id,
    'تمت إضافة دليل/مرفق', t_title, '/tasks'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_evidence ON public.task_evidence;
CREATE TRIGGER trg_notify_evidence
  AFTER INSERT ON public.task_evidence
  FOR EACH ROW EXECUTE FUNCTION public.notify_new_evidence();

-- 10) Trigger: approval decided → notify all contributors and the assignee
CREATE OR REPLACE FUNCTION public.notify_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  t_title TEXT; uid UUID;
BEGIN
  SELECT title INTO t_title FROM public.tasks WHERE id = NEW.task_id;
  FOR uid IN
    SELECT DISTINCT contributor_id FROM public.task_contributions WHERE task_id = NEW.task_id
    UNION
    SELECT assignee_id FROM public.tasks WHERE id = NEW.task_id
  LOOP
    PERFORM public.create_notification(
      uid, NEW.approver_id, 'approval_' || NEW.decision::TEXT,
      NEW.task_id, NEW.id,
      'تم اتخاذ قرار اعتماد', t_title, '/tasks'
    );
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_approval ON public.task_approvals;
CREATE TRIGGER trg_notify_approval
  AFTER INSERT ON public.task_approvals
  FOR EACH ROW EXECUTE FUNCTION public.notify_approval();
