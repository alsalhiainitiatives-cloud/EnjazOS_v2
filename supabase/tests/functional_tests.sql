-- ============================================================
-- Functional verification of the new migration's business logic
-- ============================================================
\set ON_ERROR_STOP on
BEGIN;

-- Setup: two users + a department
INSERT INTO auth.users (id, email) VALUES
  ('11111111-1111-1111-1111-111111111111', 'owner@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'helper@test.local');
-- handle_new_user trigger should create profiles + employee roles WITHOUT
-- any hard-coded super_admin grant:
DO $$
DECLARE r int;
BEGIN
  SELECT COUNT(*) INTO r FROM public.user_roles
    WHERE user_id IN ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222')
      AND role = 'employee';
  IF r <> 2 THEN RAISE EXCEPTION 'TEST1 FAIL: handle_new_user did not grant employee to both (%)' , r; END IF;
  SELECT COUNT(*) INTO r FROM public.user_roles
    WHERE user_id IN ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222')
      AND role = 'super_admin';
  IF r <> 0 THEN RAISE EXCEPTION 'TEST1 FAIL: unexpected super_admin bootstrap'; END IF;
  RAISE NOTICE 'TEST1 PASS: signup trigger grants employee only';
END $$;

-- A task
INSERT INTO public.tasks (id, title, status, priority, assignee_id, created_by)
VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 'مهمة اختبار', 'in_progress', 'high',
        '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111');

-- TEST2: deferred notification — unsubmitted insert must NOT notify
INSERT INTO public.task_contributions (id, task_id, contributor_id, note, submitted)
VALUES ('bbbbbbbb-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001',
        '22222222-2222-2222-2222-222222222222', 'مساهمة قيد الرفع', false);
DO $$
DECLARE n int;
BEGIN
  SELECT COUNT(*) INTO n FROM public.notifications WHERE kind = 'contribution_logged';
  IF n <> 0 THEN RAISE EXCEPTION 'TEST2 FAIL: notification fired before submission (%)', n; END IF;
  RAISE NOTICE 'TEST2a PASS: no notification while unsubmitted';
END $$;
UPDATE public.task_contributions SET submitted = true
  WHERE id = 'bbbbbbbb-0000-0000-0000-000000000001';
DO $$
DECLARE n int;
BEGIN
  SELECT COUNT(*) INTO n FROM public.notifications WHERE kind = 'contribution_logged';
  IF n <> 1 THEN RAISE EXCEPTION 'TEST2 FAIL: expected 1 notification after submit, got %', n; END IF;
  RAISE NOTICE 'TEST2b PASS: notification fires exactly on submission';
END $$;

-- TEST3: points on contribution approval (+10), idempotent
UPDATE public.task_contributions SET status = 'approved'
  WHERE id = 'bbbbbbbb-0000-0000-0000-000000000001';
UPDATE public.task_contributions SET status = 'approved'  -- no-op repeat
  WHERE id = 'bbbbbbbb-0000-0000-0000-000000000001';
DO $$
DECLARE p int;
BEGIN
  SELECT COALESCE(SUM(points),0) INTO p FROM public.points_ledger
    WHERE user_id = '22222222-2222-2222-2222-222222222222' AND reason = 'contribution_approved';
  IF p <> 10 THEN RAISE EXCEPTION 'TEST3 FAIL: expected 10 pts, got %', p; END IF;
  RAISE NOTICE 'TEST3 PASS: +10 on approval, idempotent';
END $$;

-- TEST4: task completion points (+20) and on-time bonus (+10)
UPDATE public.tasks
   SET due_date = now() + interval '1 day'
 WHERE id = 'aaaaaaaa-0000-0000-0000-000000000001';
UPDATE public.tasks SET status = 'done', completed_at = now()
 WHERE id = 'aaaaaaaa-0000-0000-0000-000000000001';
DO $$
DECLARE p int;
BEGIN
  SELECT COALESCE(SUM(points),0) INTO p FROM public.points_ledger
    WHERE user_id = '22222222-2222-2222-2222-222222222222'
      AND reason IN ('task_done','task_done_on_time');
  IF p <> 30 THEN RAISE EXCEPTION 'TEST4 FAIL: expected 30 pts (20+10), got %', p; END IF;
  RAISE NOTICE 'TEST4 PASS: +20 done, +10 on-time bonus';
END $$;

-- TEST5: leaderboard RPC aggregates correctly
DO $$
DECLARE total int;
BEGIN
  SELECT lb.total_points INTO total
    FROM public.get_points_leaderboard(NULL, 10) lb
   WHERE lb.user_id = '22222222-2222-2222-2222-222222222222';
  IF total <> 40 THEN RAISE EXCEPTION 'TEST5 FAIL: leaderboard total expected 40, got %', total; END IF;
  RAISE NOTICE 'TEST5 PASS: leaderboard RPC returns 40 pts';
END $$;

-- TEST6: progress recalc resets when last subtask is deleted
INSERT INTO public.tasks (id, title, status, priority, created_by)
VALUES ('aaaaaaaa-0000-0000-0000-000000000002', 'مهمة أم', 'in_progress', 'medium',
        '11111111-1111-1111-1111-111111111111');
INSERT INTO public.tasks (id, title, status, priority, created_by, parent_task_id)
VALUES ('aaaaaaaa-0000-0000-0000-000000000003', 'بند فرعي', 'done', 'medium',
        '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002');
DO $$
DECLARE pr int;
BEGIN
  SELECT progress INTO pr FROM public.tasks WHERE id = 'aaaaaaaa-0000-0000-0000-000000000002';
  IF pr <> 100 THEN RAISE EXCEPTION 'TEST6 FAIL: parent should be 100 with one done subtask, got %', pr; END IF;
END $$;
DELETE FROM public.tasks WHERE id = 'aaaaaaaa-0000-0000-0000-000000000003';
DO $$
DECLARE pr int;
BEGIN
  SELECT progress INTO pr FROM public.tasks WHERE id = 'aaaaaaaa-0000-0000-0000-000000000002';
  IF pr <> 0 THEN RAISE EXCEPTION 'TEST6 FAIL: stale progress after deleting last subtask, got %', pr; END IF;
  RAISE NOTICE 'TEST6 PASS: progress resets to 0 when last checklist item deleted';
END $$;

ROLLBACK; -- leave the test DB clean
\echo ALL_FUNCTIONAL_TESTS_PASSED
