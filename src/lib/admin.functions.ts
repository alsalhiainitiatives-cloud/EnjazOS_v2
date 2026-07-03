import { createServerFn } from "@tanstack/react-start";
import type { User } from "@supabase/supabase-js";
import { z } from "zod";
import { requireRolesMiddleware } from "@/integrations/supabase/role-middleware";
import { ADMIN_PLUS, SUPER_ONLY } from "@/lib/permissions";
import type { AppRole } from "@/lib/auth-context";

type AdminUserRoleRow = {
  id: string;
  role: AppRole;
};

export type AdminUserRow = {
  id: string;
  email: string;
  full_name_ar: string | null;
  full_name_en: string | null;
  job_title_ar: string | null;
  job_title_en: string | null;
  department_id: string | null;
  status: "active" | "inactive" | "suspended";
  auth_created_at: string | null;
  last_sign_in_at: string | null;
  email_confirmed_at: string | null;
  roles: AdminUserRoleRow[];
};

const fallbackNameFromEmail = (email: string) => email.split("@")[0] || email;

const getMetadataValue = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
};

export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireRolesMiddleware(ADMIN_PLUS)])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const authUsers: User[] = [];
    let page = 1;
    const perPage = 1000;

    while (true) {
      const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
      if (error) throw new Error(error.message);
      authUsers.push(...data.users);
      if (data.users.length < perPage) break;
      page += 1;
    }

    const authUserIds = authUsers.map((user) => user.id);
    let profiles: AdminUserRow[] = [];

    if (authUserIds.length > 0) {
      const { data: existingProfiles, error: profileErr } = await supabaseAdmin
        .from("profiles")
        .select("id, email, full_name_ar, full_name_en, job_title_ar, job_title_en, department_id, status")
        .in("id", authUserIds);
      if (profileErr) throw new Error(profileErr.message);

      const existingProfileIds = new Set((existingProfiles ?? []).map((profile) => profile.id));
      const missingProfiles = authUsers
        .filter((user) => !existingProfileIds.has(user.id) && user.email)
        .map((user) => {
          const email = user.email!;
          const metadata = user.user_metadata as Record<string, unknown> | undefined;
          const fullName = getMetadataValue(metadata, "full_name") ?? fallbackNameFromEmail(email);
          return {
            id: user.id,
            email,
            full_name_ar: getMetadataValue(metadata, "full_name_ar") ?? fullName,
            full_name_en: getMetadataValue(metadata, "full_name_en") ?? fullName,
            avatar_url: getMetadataValue(metadata, "avatar_url"),
          };
        });

      if (missingProfiles.length > 0) {
        const { error: insertErr } = await supabaseAdmin
          .from("profiles")
          .upsert(missingProfiles, { onConflict: "id", ignoreDuplicates: true });
        if (insertErr) throw new Error(insertErr.message);
      }

      const { data: refreshedProfiles, error: refreshErr } = await supabaseAdmin
        .from("profiles")
        .select("id, email, full_name_ar, full_name_en, job_title_ar, job_title_en, department_id, status")
        .in("id", authUserIds);
      if (refreshErr) throw new Error(refreshErr.message);

      const profilesById = new Map((refreshedProfiles ?? []).map((profile) => [profile.id, profile]));
      const { data: roles, error: rolesErr } = await supabaseAdmin
        .from("user_roles")
        .select("id, user_id, role")
        .in("user_id", authUserIds);
      if (rolesErr) throw new Error(rolesErr.message);

      const rolesByUser = new Map<string, AdminUserRoleRow[]>();
      for (const role of roles ?? []) {
        const list = rolesByUser.get(role.user_id) ?? [];
        list.push({ id: role.id, role: role.role as AppRole });
        rolesByUser.set(role.user_id, list);
      }

      profiles = authUsers
        .filter((user) => user.email)
        .map((user) => {
          const profile = profilesById.get(user.id);
          const email = user.email!;
          return {
            id: user.id,
            email: profile?.email ?? email,
            full_name_ar: profile?.full_name_ar ?? fallbackNameFromEmail(email),
            full_name_en: profile?.full_name_en ?? fallbackNameFromEmail(email),
            job_title_ar: profile?.job_title_ar ?? null,
            job_title_en: profile?.job_title_en ?? null,
            department_id: profile?.department_id ?? null,
            status: (profile?.status ?? "active") as AdminUserRow["status"],
            auth_created_at: user.created_at ?? null,
            last_sign_in_at: user.last_sign_in_at ?? null,
            email_confirmed_at: user.email_confirmed_at ?? null,
            roles: rolesByUser.get(user.id) ?? [],
          } satisfies AdminUserRow;
        })
        .sort((a, b) => (b.auth_created_at ?? "").localeCompare(a.auth_created_at ?? ""));
    }

    return { users: profiles };
  });

const CreateUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).optional().or(z.literal("")),
  full_name_ar: z.string().optional(),
  full_name_en: z.string().optional(),
  job_title_ar: z.string().optional(),
  job_title_en: z.string().optional(),
  department_id: z.string().uuid().nullable().optional(),
  role: z.enum(["super_admin", "admin", "manager", "employee"]),
  send_invite: z.boolean().optional(),
  redirect_to: z.string().url().optional(),
});

export const adminCreateUser = createServerFn({ method: "POST" })
  .middleware([requireRolesMiddleware(SUPER_ONLY)])
  .inputValidator((d: unknown) => CreateUserSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const useInvite = data.send_invite || !data.password;
    const metadata = {
      full_name_ar: data.full_name_ar,
      full_name_en: data.full_name_en,
    };

    let userId: string;

    if (useInvite) {
      const { data: invited, error: invErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(
        data.email,
        { data: metadata, redirectTo: data.redirect_to },
      );
      if (invErr || !invited.user) throw new Error(invErr?.message ?? "Failed to invite user");
      userId = invited.user.id;
    } else {
      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email: data.email,
        password: data.password!,
        email_confirm: true,
        user_metadata: metadata,
      });
      if (createErr || !created.user) throw new Error(createErr?.message ?? "Failed to create user");
      userId = created.user.id;
    }

    const profilePayload = {
      id: userId,
      email: data.email,
      full_name_ar: data.full_name_ar ?? fallbackNameFromEmail(data.email),
      full_name_en: data.full_name_en ?? fallbackNameFromEmail(data.email),
      job_title_ar: data.job_title_ar ?? null,
      job_title_en: data.job_title_en ?? null,
      department_id: data.department_id ?? null,
    };

    const { error: profileErr } = await supabaseAdmin
      .from("profiles")
      .upsert(profilePayload, { onConflict: "id" });
    if (profileErr) throw new Error(profileErr.message);

    // Ensure the requested role is present even if the DB signup trigger did not run.
    if (data.role !== "employee") {
      await supabaseAdmin.from("user_roles").delete().eq("user_id", userId).eq("role", "employee");
    }
    const { error: roleErr } = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: userId, role: data.role, granted_by: context.userId }, { onConflict: "user_id,role" });
    if (roleErr) throw new Error(roleErr.message);

    return { id: userId, invited: useInvite };
  });

const ResendInviteSchema = z.object({
  email: z.string().email(),
  redirect_to: z.string().url().optional(),
});

export const adminResendInvite = createServerFn({ method: "POST" })
  .middleware([requireRolesMiddleware(SUPER_ONLY)])
  .inputValidator((d: unknown) => ResendInviteSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Send a password recovery / magic link so the user can set credentials & sign in.
    const { error } = await supabaseAdmin.auth.admin.inviteUserByEmail(data.email, {
      redirectTo: data.redirect_to,
    });
    if (error) {
      // If already invited / exists, fall back to password recovery email
      const { error: recErr } = await supabaseAdmin.auth.resetPasswordForEmail(data.email, {
        redirectTo: data.redirect_to,
      });
      if (recErr) throw new Error(recErr.message);
    }
    return { ok: true };
  });

const UpdateUserSchema = z.object({
  id: z.string().uuid(),
  full_name_ar: z.string().optional().nullable(),
  full_name_en: z.string().optional().nullable(),
  job_title_ar: z.string().optional().nullable(),
  job_title_en: z.string().optional().nullable(),
  department_id: z.string().uuid().nullable().optional(),
  status: z.enum(["active", "inactive", "suspended"]).optional(),
});

export const adminUpdateUser = createServerFn({ method: "POST" })
  .middleware([requireRolesMiddleware(ADMIN_PLUS)])
  .inputValidator((d: unknown) => UpdateUserSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { id, ...rest } = data;
    const patch: Record<string, string | null> = {};
    for (const [k, v] of Object.entries(rest)) {
      if (v === undefined) continue;
      patch[k] = v === "" ? null : (v as string | null);
    }
    if (Object.keys(patch).length === 0) return { ok: true };
    const { error } = await supabaseAdmin.from("profiles").update(patch as never).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const ResetPasswordSchema = z.object({
  id: z.string().uuid(),
  password: z.string().min(8),
});

export const adminResetPassword = createServerFn({ method: "POST" })
  .middleware([requireRolesMiddleware(SUPER_ONLY)])
  .inputValidator((d: unknown) => ResetPasswordSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.updateUserById(data.id, { password: data.password });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
