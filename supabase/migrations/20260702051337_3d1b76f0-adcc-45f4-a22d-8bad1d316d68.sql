CREATE OR REPLACE FUNCTION public.notify_claim_decision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  t_title TEXT;
  approved_pct NUMERIC(5,2);
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  SELECT title INTO t_title FROM public.tasks WHERE id = NEW.task_id;
  approved_pct := COALESCE(NEW.approved_share_pct, NEW.proposed_share_pct);

  IF NEW.status = 'approved' THEN
    INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
      VALUES (NEW.task_id, NEW.reviewer_id, 'claim_approved'::public.task_activity_kind, NEW.id::TEXT);

    INSERT INTO public.task_collaborators(
      task_id,
      user_id,
      invited_by,
      role,
      status,
      responded_at,
      contribution_pct,
      decline_reason
    )
    VALUES (
      NEW.task_id,
      NEW.claimant_id,
      NEW.reviewer_id,
      'helper'::public.collaborator_role,
      'accepted'::public.collaborator_status,
      now(),
      approved_pct,
      NULL
    )
    ON CONFLICT (task_id, user_id) DO UPDATE
      SET status = 'accepted'::public.collaborator_status,
          invited_by = COALESCE(public.task_collaborators.invited_by, EXCLUDED.invited_by),
          role = EXCLUDED.role,
          responded_at = now(),
          contribution_pct = EXCLUDED.contribution_pct,
          decline_reason = NULL,
          updated_at = now();

    INSERT INTO public.task_contributions(
      task_id,
      contributor_id,
      note,
      kind,
      status
    )
    VALUES (
      NEW.task_id,
      NEW.claimant_id,
      NEW.role_note,
      'requested'::public.contribution_kind,
      'approved'::public.contribution_status
    );

    PERFORM public.create_notification(
      NEW.claimant_id,
      NEW.reviewer_id,
      'claim_approved',
      NEW.task_id,
      NEW.id,
      'تم اعتماد إثبات مساهمتك',
      t_title,
      '/contributions'
    );
  ELSIF NEW.status = 'rejected' THEN
    INSERT INTO public.task_activity(task_id, actor_id, kind, to_value)
      VALUES (NEW.task_id, NEW.reviewer_id, 'claim_rejected'::public.task_activity_kind, NEW.id::TEXT);

    PERFORM public.create_notification(
      NEW.claimant_id,
      NEW.reviewer_id,
      'claim_rejected',
      NEW.task_id,
      NEW.id,
      'تم رفض إثبات المساهمة',
      COALESCE(NEW.decision_note, t_title),
      '/inbox'
    );
  END IF;

  RETURN NEW;
END;
$function$;