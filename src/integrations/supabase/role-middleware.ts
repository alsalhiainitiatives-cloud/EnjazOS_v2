import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { AppRole } from "@/lib/auth-context";
import { hasAnyRole } from "@/lib/permissions";

/**
 * Server-function middleware factory: requires the caller to hold at least
 * one of `allowed` roles. Builds on `requireSupabaseAuth` so it inherits the
 * bearer-validated `supabase` client + `userId`.
 *
 * Use on every privileged server function — never trust the client.
 */
export function requireRolesMiddleware(allowed: AppRole[]) {
  return createMiddleware({ type: "function" })
    .middleware([requireSupabaseAuth])
    .server(async ({ next, context }) => {
      const { data, error } = await context.supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", context.userId);
      if (error) throw new Error("Forbidden: role lookup failed");
      const held = ((data ?? []) as { role: AppRole }[]).map((r) => r.role);
      if (!hasAnyRole(held, allowed)) {
        throw new Error("Forbidden: insufficient role");
      }
      return next({ context: { roles: held } });
    });
}
