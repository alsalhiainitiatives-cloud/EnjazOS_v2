-- Retry: triggers only, realtime already added
CREATE OR REPLACE FUNCTION public.notify_claim_submitted()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t_row RECORD; uid UUID;
BEGIN
  SELECT id, title, created_by, assignee_id, department_id INTO t_row FROM public.tasks WHERE id = NEW.task_id;
  INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
    VALUES (NEW.task_id, NEW.claimant_id, 'claim_submitted', NEW.id::TEXT);
  FOR uid IN
    SELECT DISTINCT u FROM (
      SELECT t_row.created_by AS u
      UNION SELECT t_row.assignee_id
      UNION SELECT ur.user_id FROM public.user_roles ur JOIN public.profiles p ON p.id = ur.user_id
        WHERE ur.role = 'manager' AND p.department_id = t_row.department_id
    ) s WHERE u IS NOT NULL AND u <> NEW.claimant_id
  LOOP
    PERFORM public.create_notification(uid, NEW.claimant_id, 'claim_submitted', NEW.task_id, NEW.id,
      'طلب إثبات مساهمة خفية', t_row.title, '/inbox');
  END LOOP;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_notify_claim_submitted ON public.task_contribution_claims;
CREATE TRIGGER trg_notify_claim_submitted AFTER INSERT ON public.task_contribution_claims
  FOR EACH ROW EXECUTE FUNCTION public.notify_claim_submitted();

CREATE OR REPLACE FUNCTION public.notify_claim_decision()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t_title TEXT;
BEGIN
  IF NEW.status = OLD.status THEN RETURN NEW; END IF;
  SELECT title INTO t_title FROM public.tasks WHERE id = NEW.task_id;
  IF NEW.status = 'approved' THEN
    INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
      VALUES (NEW.task_id, NEW.reviewer_id, 'claim_approved', NEW.id::TEXT);
    INSERT INTO public.task_collaborators(task_id, user_id, invited_by, role, status, decided_at, share_pct)
      VALUES (NEW.task_id, NEW.claimant_id, NEW.reviewer_id, 'helper', 'accepted', now(),
              COALESCE(NEW.approved_share_pct, NEW.proposed_share_pct))
      ON CONFLICT DO NOTHING;
    INSERT INTO public.task_contributions(task_id, contributor_id, share_pct, note, created_by)
      VALUES (NEW.task_id, NEW.claimant_id, COALESCE(NEW.approved_share_pct, NEW.proposed_share_pct),
              NEW.role_note, NEW.reviewer_id);
    PERFORM public.create_notification(NEW.claimant_id, NEW.reviewer_id, 'claim_approved',
      NEW.task_id, NEW.id, 'تم اعتماد إثبات مساهمتك', t_title, '/contributions');
  ELSIF NEW.status = 'rejected' THEN
    INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
      VALUES (NEW.task_id, NEW.reviewer_id, 'claim_rejected', NEW.id::TEXT);
    PERFORM public.create_notification(NEW.claimant_id, NEW.reviewer_id, 'claim_rejected',
      NEW.task_id, NEW.id, 'تم رفض إثبات المساهمة', COALESCE(NEW.decision_note, t_title), '/inbox');
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_notify_claim_decision ON public.task_contribution_claims;
CREATE TRIGGER trg_notify_claim_decision AFTER UPDATE ON public.task_contribution_claims
  FOR EACH ROW EXECUTE FUNCTION public.notify_claim_decision();

CREATE OR REPLACE FUNCTION public.notify_verbal_request()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.origin = 'verbal_request' AND NEW.verbal_manager_id IS NOT NULL THEN
    INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
      VALUES (NEW.id, NEW.created_by, 'verbal_submitted', NEW.verbal_manager_id::TEXT);
    PERFORM public.create_notification(NEW.verbal_manager_id, NEW.created_by, 'verbal_submitted',
      NEW.id, NEW.id, 'طلب اعتماد تكليف شفهي', NEW.title, '/inbox');
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.verbal_activation IS DISTINCT FROM OLD.verbal_activation
     AND NEW.origin = 'verbal_request' THEN
    IF NEW.verbal_activation = 'approved' THEN
      INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
        VALUES (NEW.id, auth.uid(), 'verbal_activated', NEW.id::TEXT);
      PERFORM public.create_notification(NEW.created_by, auth.uid(), 'verbal_activated',
        NEW.id, NEW.id, 'تم اعتماد التكليف الشفهي', NEW.title, '/tasks');
    ELSIF NEW.verbal_activation = 'dismissed' THEN
      INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
        VALUES (NEW.id, auth.uid(), 'verbal_dismissed', NEW.id::TEXT);
      PERFORM public.create_notification(NEW.created_by, auth.uid(), 'verbal_dismissed',
        NEW.id, NEW.id, 'تم رفض التكليف الشفهي', NEW.title, '/tasks');
    END IF;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_notify_verbal_request_ins ON public.tasks;
CREATE TRIGGER trg_notify_verbal_request_ins AFTER INSERT ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.notify_verbal_request();
DROP TRIGGER IF EXISTS trg_notify_verbal_request_upd ON public.tasks;
CREATE TRIGGER trg_notify_verbal_request_upd AFTER UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.notify_verbal_request();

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
    SELECT COALESCE(SUM(share_pct), 0) INTO share FROM public.task_contributions
      WHERE task_id = NEW.id AND contributor_id = uid;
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
DROP TRIGGER IF EXISTS trg_notify_task_closure ON public.tasks;
CREATE TRIGGER trg_notify_task_closure AFTER UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.notify_task_closure();