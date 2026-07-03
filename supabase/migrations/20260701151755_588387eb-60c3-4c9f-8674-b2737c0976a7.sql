INSERT INTO public.user_roles (user_id, role)
SELECT id, 'super_admin'::app_role FROM auth.users WHERE email = 'mohamed.alsafi17@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

DELETE FROM public.user_roles
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'mohamed.alsafi17@gmail.com')
  AND role <> 'super_admin';