ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'contribution_logged';
ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'evidence_added';
ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'approval_approved';
ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'approval_rejected';
ALTER TYPE public.task_activity_kind ADD VALUE IF NOT EXISTS 'approval_needs_review';