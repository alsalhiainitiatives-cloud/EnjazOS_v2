
-- 1) Broaden SELECT so any authenticated employee can browse organization tasks
DROP POLICY IF EXISTS tasks_select ON public.tasks;
CREATE POLICY tasks_select ON public.tasks
  FOR SELECT TO authenticated
  USING (true);

-- 2) Re-assert INSERT policy: any authenticated user may create a task they own
DROP POLICY IF EXISTS tasks_insert ON public.tasks;
CREATE POLICY tasks_insert ON public.tasks
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());

-- 3) Seed departments
INSERT INTO public.departments (name_ar, name_en)
SELECT 'تقنية المعلومات', 'Information Technology'
WHERE NOT EXISTS (SELECT 1 FROM public.departments WHERE name_en = 'Information Technology');

INSERT INTO public.departments (name_ar, name_en)
SELECT 'التسويق', 'Marketing'
WHERE NOT EXISTS (SELECT 1 FROM public.departments WHERE name_en = 'Marketing');

-- 4) Seed 10 demo tasks tied to existing profiles (only if none exist yet)
DO $$
DECLARE
  it_dept UUID;
  mk_dept UUID;
  u1 UUID; u2 UUID; u3 UUID;
  demo_count INT;
BEGIN
  SELECT id INTO it_dept FROM public.departments WHERE name_en = 'Information Technology' LIMIT 1;
  SELECT id INTO mk_dept FROM public.departments WHERE name_en = 'Marketing' LIMIT 1;

  SELECT id INTO u1 FROM public.profiles ORDER BY created_at ASC LIMIT 1;
  SELECT id INTO u2 FROM public.profiles ORDER BY created_at ASC OFFSET 1 LIMIT 1;
  SELECT id INTO u3 FROM public.profiles ORDER BY created_at ASC OFFSET 2 LIMIT 1;

  IF u1 IS NULL THEN
    RAISE NOTICE 'No profiles found — skipping task seed.';
    RETURN;
  END IF;
  u2 := COALESCE(u2, u1);
  u3 := COALESCE(u3, u1);

  SELECT COUNT(*) INTO demo_count FROM public.tasks WHERE title LIKE '[DEMO]%';
  IF demo_count > 0 THEN
    RAISE NOTICE 'Demo tasks already seeded.';
    RETURN;
  END IF;

  INSERT INTO public.tasks (title, description, status, priority, assignee_id, created_by, department_id, due_date, origin) VALUES
    ('[DEMO] إعداد خطة الشبكة الداخلية', 'مراجعة بنية الشبكة وتحديث الخطة السنوية.', 'todo', 'high', u1, u1, it_dept, now() + interval '7 days', 'platform'),
    ('[DEMO] ترحيل قاعدة البيانات', 'ترحيل قاعدة بيانات النظام إلى الإصدار الأحدث.', 'in_progress', 'urgent', u2, u1, it_dept, now() + interval '3 days', 'platform'),
    ('[DEMO] مراجعة سياسة الأمن السيبراني', 'تدقيق السياسات الحالية واقتراح تحسينات.', 'in_review', 'high', u3, u2, it_dept, now() + interval '10 days', 'platform'),
    ('[DEMO] تركيب أجهزة الاجتماعات', 'تجهيز قاعة الاجتماعات الرئيسية.', 'done', 'medium', u2, u1, it_dept, now() - interval '2 days', 'platform'),
    ('[DEMO] حملة رمضان التسويقية', 'إطلاق حملة توعوية لشهر رمضان.', 'in_progress', 'high', u3, u2, mk_dept, now() + interval '14 days', 'platform'),
    ('[DEMO] تصميم الهوية البصرية الجديدة', 'تحديث الهوية وشعارات المنصة.', 'todo', 'medium', u2, u3, mk_dept, now() + interval '21 days', 'platform'),
    ('[DEMO] تقرير أداء الربع الثاني', 'إعداد تقرير الأداء التسويقي.', 'in_review', 'medium', u1, u3, mk_dept, now() + interval '5 days', 'platform'),
    ('[DEMO] لقاء الشراكات المجتمعية', 'التنسيق للقاء السنوي للشركاء.', 'todo', 'low', u3, u1, mk_dept, now() + interval '30 days', 'platform'),
    ('[DEMO] مطالبة شفهية — دعم فني', 'طلب شفهي من مدير الإدارة لتحسين الدعم.', 'draft', 'medium', u2, u2, it_dept, now() + interval '4 days', 'verbal_request'),
    ('[DEMO] أرشفة الملفات القديمة', 'ترحيل الأرشيف الورقي إلى النظام الرقمي.', 'cancelled', 'low', u1, u2, it_dept, now() - interval '10 days', 'platform');

  -- Add a helper collaborator on one task so "Supporting" tab has data
  INSERT INTO public.task_collaborators (task_id, user_id, invited_by, role, status, responded_at, contribution_pct)
  SELECT t.id, u3, u1, 'helper', 'accepted', now(), 20
  FROM public.tasks t
  WHERE t.title = '[DEMO] ترحيل قاعدة البيانات'
    AND NOT EXISTS (SELECT 1 FROM public.task_collaborators c WHERE c.task_id = t.id AND c.user_id = u3);
END $$;
