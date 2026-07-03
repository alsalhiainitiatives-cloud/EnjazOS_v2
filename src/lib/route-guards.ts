import { redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import type { AppRole } from "@/lib/auth-context";
import { hasAnyRole } from "@/lib/permissions";

/**
 * Build a `beforeLoad` guard that requires the signed-in user to hold at
 * least one of `allowed` roles. Unauthenticated → /auth. Forbidden → /forbidden.
 *
 * The managed `_authenticated` layout already redirects anonymous users to
 * /auth, but we re-check here so direct deep links can't bypass on edge cases
 * (and so the guard returns the role list to the route as context).
 */
export function requireRoles(allowed: AppRole[]) {
  return async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth" });
    }
    const { data: rows } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id);
    const held = ((rows ?? []) as { role: AppRole }[]).map((r) => r.role);
    if (!hasAnyRole(held, allowed)) {
      throw redirect({ to: "/forbidden" });
    }
    return { roles: held };
  };
}
