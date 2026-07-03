ALTER PUBLICATION supabase_realtime ADD TABLE public.task_collaborators;
ALTER TABLE public.task_collaborators REPLICA IDENTITY FULL;