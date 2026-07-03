import type { AppRole } from "@/lib/auth-context";

/**
 * Centralized RBAC matrix. The single source of truth for what each role can do.
 *
 * Role hierarchy (highest to lowest):
 *   super_admin > admin > manager > employee
 *
 * A user may hold multiple roles; access is granted if ANY held role is allowed.
 */

export const ROLE_RANK: Record<AppRole, number> = {
  super_admin: 4,
  admin: 3,
  manager: 2,
  employee: 1,
};

/** All authenticated users (any role). */
export const ANY_ROLE: AppRole[] = ["super_admin", "admin", "manager", "employee"];
/** Manager and above. */
export const MANAGER_PLUS: AppRole[] = ["super_admin", "admin", "manager"];
/** Admin and above. */
export const ADMIN_PLUS: AppRole[] = ["super_admin", "admin"];
/** Super admin only. */
export const SUPER_ONLY: AppRole[] = ["super_admin"];

/**
 * Route → allowed roles. Used by route guards AND by the sidebar to hide
 * links the current user cannot open.
 */
export const ROUTE_PERMISSIONS: Record<string, AppRole[]> = {
  "/dashboard": ANY_ROLE,
  "/tasks": ANY_ROLE,
  "/inbox": ANY_ROLE,
  "/contributions": ANY_ROLE,
  "/settings": SUPER_ONLY,
  "/projects": MANAGER_PLUS,
  "/team": ANY_ROLE,
  "/reports": MANAGER_PLUS,
  "/admin": ADMIN_PLUS,
};

/**
 * Action-level permissions (used inside pages to show/hide buttons, and
 * mirrored on the server for any privileged server function).
 */
export const ACTION_PERMISSIONS = {
  // Tasks
  "task.create": ANY_ROLE,
  "task.edit_any": MANAGER_PLUS,
  "task.delete": MANAGER_PLUS,
  "task.approve": MANAGER_PLUS,
  // Admin surfaces
  "department.manage": ADMIN_PLUS,
  "user.create": SUPER_ONLY,
  "user.assign_department": ADMIN_PLUS,
  "role.manage": SUPER_ONLY,
  // Reporting
  "reports.view": MANAGER_PLUS,
  "reports.org_wide": ADMIN_PLUS,
} satisfies Record<string, AppRole[]>;

export type ActionKey = keyof typeof ACTION_PERMISSIONS;

/** True if any held role is in `allowed`. */
export function hasAnyRole(held: AppRole[], allowed: AppRole[]): boolean {
  return held.some((r) => allowed.includes(r));
}

export function canAccessRoute(held: AppRole[], path: string): boolean {
  const allowed = ROUTE_PERMISSIONS[path] ?? ANY_ROLE;
  return hasAnyRole(held, allowed);
}

export function canPerform(held: AppRole[], action: ActionKey): boolean {
  return hasAnyRole(held, ACTION_PERMISSIONS[action]);
}

export function highestRole(held: AppRole[]): AppRole | null {
  if (held.length === 0) return null;
  return held.reduce((a, b) => (ROLE_RANK[a] >= ROLE_RANK[b] ? a : b));
}
