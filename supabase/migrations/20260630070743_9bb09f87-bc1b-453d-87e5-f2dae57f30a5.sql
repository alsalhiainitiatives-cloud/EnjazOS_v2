
-- Add FK from notifications.actor_id to profiles.id so PostgREST can embed actor profile
ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_actor_profile_fkey
  FOREIGN KEY (actor_id) REFERENCES public.profiles(id) ON DELETE SET NULL;
