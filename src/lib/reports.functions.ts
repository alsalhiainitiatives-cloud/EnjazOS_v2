import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireRolesMiddleware } from "@/integrations/supabase/role-middleware";
import { MANAGER_PLUS, ADMIN_PLUS } from "@/lib/permissions";

// ---------- shared types ----------

export type ReportFilters = {
  from: string; // ISO date
  to: string; // ISO date
  departmentId?: string | null;
  employeeId?: string | null;
  status?: string[];
};

export type KpiBlock = {
  total: number;
  done: number;
  in_progress: number;
  overdue: number;
  completion_rate: number; // 0-100
  on_time_rate: number;
  avg_cycle_days: number;
};

export type InstitutionalDTO = {
  filters: ReportFilters;
  kpis: KpiBlock;
  departments: Array<{
    id: string;
    name_ar: string;
    name_en: string;
    total: number;
    done: number;
    in_progress: number;
    overdue: number;
    completion_rate: number;
    avg_progress: number;
  }>;
  funnel: Record<string, number>;
  topContributors: Array<{
    user_id: string;
    name_ar: string | null;
    name_en: string | null;
    contributions: number;
    approved_tasks: number;
  }>;
  timeline: Array<{ date: string; created: number; completed: number }>;
};

export type DepartmentReportDTO = {
  filters: ReportFilters;
  department: { id: string; name_ar: string; name_en: string } | null;
  kpis: KpiBlock;
  leaderboard: Array<{
    user_id: string;
    name_ar: string | null;
    name_en: string | null;
    total: number;
    done: number;
    on_time_rate: number;
    contribution_pct: number;
  }>;
  bottlenecks: Array<{
    task_id: string;
    title: string;
    status: string;
    priority: string;
    days_in_progress: number;
    owner_name: string | null;
  }>;
  collaboration: { sent: number; received: number; accepted: number; declined: number };
  funnel: Record<string, number>;
};

export type EmployeeReportDTO = {
  filters: ReportFilters;
  employee: {
    id: string;
    name_ar: string | null;
    name_en: string | null;
    department_id: string | null;
    department_name_ar: string | null;
    department_name_en: string | null;
  } | null;
  kpis: KpiBlock;
  productivity: Array<{ month: string; completed: number; created: number }>;
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    due_date: string | null;
    completed_at: string | null;
    on_time: boolean | null;
    progress: number;
  }>;
  quality: { approved: number; rejected: number; needs_review: number };
  peer_support: { collaborator_tasks: number; contributions: number };
};

// ---------- helpers ----------

const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 1000) / 10);

const FiltersSchema = z.object({
  from: z.string(),
  to: z.string(),
  departmentId: z.string().uuid().nullable().optional(),
  employeeId: z.string().uuid().nullable().optional(),
  status: z.array(z.string()).optional(),
});

function clampRange(f: { from: string; to: string }): { from: string; to: string } {
  const from = new Date(f.from);
  const to = new Date(f.to);
  const MAX = 366 * 86400000;
  if (isNaN(from.getTime()) || isNaN(to.getTime())) throw new Error("Invalid date range");
  if (to.getTime() - from.getTime() > MAX) throw new Error("Date range too large (max 1 year)");
  if (from > to) throw new Error("From > To");
  return { from: from.toISOString(), to: to.toISOString() };
}

function computeKpis(tasks: Array<any>): KpiBlock {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "done").length;
  const in_progress = tasks.filter((t) => ["in_progress", "in_review"].includes(t.status)).length;
  const now = new Date().toISOString();
  const overdue = tasks.filter(
    (t) => t.due_date && t.due_date < now && t.status !== "done" && t.status !== "cancelled",
  ).length;
  const doneTasks = tasks.filter((t) => t.status === "done");
  const onTime = doneTasks.filter(
    (t) => !t.due_date || (t.completed_at && t.completed_at <= t.due_date),
  ).length;
  const cycles = doneTasks
    .filter((t) => t.completed_at && t.created_at)
    .map((t) => (new Date(t.completed_at).getTime() - new Date(t.created_at).getTime()) / 86400000);
  const avg_cycle_days =
    cycles.length === 0
      ? 0
      : Math.round((cycles.reduce((a, b) => a + b, 0) / cycles.length) * 10) / 10;
  return {
    total,
    done,
    in_progress,
    overdue,
    completion_rate: pct(done, total),
    on_time_rate: pct(onTime, doneTasks.length),
    avg_cycle_days,
  };
}

// ---------- Institutional ----------

export const getInstitutionalReport = createServerFn({ method: "POST" })
  .middleware([requireRolesMiddleware(ADMIN_PLUS)])
  .inputValidator((d: unknown) => FiltersSchema.parse(d))
  .handler(async ({ data }): Promise<InstitutionalDTO> => {
    const range = clampRange(data);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supa = supabaseAdmin;

    let q = supa
      .from("tasks")
      .select(
        "id, status, priority, due_date, completed_at, created_at, department_id, assignee_id, progress, title, created_by",
      )
      .is("parent_task_id", null)
      .gte("created_at", range.from)
      .lte("created_at", range.to);
    if (data.departmentId) q = q.eq("department_id", data.departmentId);
    if (data.status?.length) q = q.in("status", data.status as any);

    const [tasksRes, deptsRes, contribsRes, approvalsRes] = await Promise.all([
      q,
      supa.from("departments").select("id, name_ar, name_en"),
      supa
        .from("task_contributions")
        .select(
          "contributor_id, profiles:profiles!task_contributions_contributor_id_fkey(full_name_ar, full_name_en)",
        )
        .gte("created_at", range.from)
        .lte("created_at", range.to),
      supa.from("task_approvals").select("approver_id, decision").eq("decision", "approved"),
    ]);

    const tasks = (tasksRes.data ?? []) as any[];
    const depts = (deptsRes.data ?? []) as any[];
    const contribs = (contribsRes.data ?? []) as any[];

    const kpis = computeKpis(tasks);
    const now = new Date().toISOString();

    const departments = depts
      .map((d) => {
        const dt = tasks.filter((t) => t.department_id === d.id);
        const done = dt.filter((t) => t.status === "done").length;
        const ip = dt.filter((t) => ["in_progress", "in_review"].includes(t.status)).length;
        const overdue = dt.filter(
          (t) => t.due_date && t.due_date < now && t.status !== "done" && t.status !== "cancelled",
        ).length;
        const avgProg =
          dt.length === 0
            ? 0
            : Math.round(dt.reduce((s, t) => s + (t.progress ?? 0), 0) / dt.length);
        return {
          id: d.id,
          name_ar: d.name_ar,
          name_en: d.name_en,
          total: dt.length,
          done,
          in_progress: ip,
          overdue,
          completion_rate: pct(done, dt.length),
          avg_progress: avgProg,
        };
      })
      .sort((a, b) => b.total - a.total);

    const funnel: Record<string, number> = {};
    for (const t of tasks) funnel[t.status] = (funnel[t.status] ?? 0) + 1;

    const contribMap = new Map<
      string,
      { c: number; name_ar: string | null; name_en: string | null }
    >();
    for (const c of contribs) {
      const row = contribMap.get(c.contributor_id) ?? {
        c: 0,
        name_ar: c.profiles?.full_name_ar ?? null,
        name_en: c.profiles?.full_name_en ?? null,
      };
      row.c += 1;
      contribMap.set(c.contributor_id, row);
    }
    const approvedByUser = new Map<string, number>();
    for (const a of (approvalsRes.data ?? []) as any[]) {
      approvedByUser.set(a.approver_id, (approvedByUser.get(a.approver_id) ?? 0) + 1);
    }
    const topContributors = [...contribMap.entries()]
      .map(([user_id, v]) => ({
        user_id,
        name_ar: v.name_ar,
        name_en: v.name_en,
        contributions: v.c,
        approved_tasks: approvedByUser.get(user_id) ?? 0,
      }))
      .sort((a, b) => b.contributions - a.contributions)
      .slice(0, 10);

    // Timeline by day
    const byDay = new Map<string, { created: number; completed: number }>();
    for (const t of tasks) {
      const d = t.created_at.slice(0, 10);
      const row = byDay.get(d) ?? { created: 0, completed: 0 };
      row.created += 1;
      byDay.set(d, row);
    }
    for (const t of tasks) {
      if (t.completed_at) {
        const d = t.completed_at.slice(0, 10);
        const row = byDay.get(d) ?? { created: 0, completed: 0 };
        row.completed += 1;
        byDay.set(d, row);
      }
    }
    const timeline = [...byDay.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, v]) => ({ date, ...v }));

    return { filters: { ...data, ...range }, kpis, departments, funnel, topContributors, timeline };
  });

// ---------- Departmental ----------

export const getDepartmentReport = createServerFn({ method: "POST" })
  .middleware([requireRolesMiddleware(MANAGER_PLUS)])
  .inputValidator((d: unknown) => FiltersSchema.parse(d))
  .handler(async ({ data, context }): Promise<DepartmentReportDTO> => {
    const range = clampRange(data);
    const { supabase, userId, roles } = context as any;
    const isAdmin = (roles as string[]).some((r) => r === "admin" || r === "super_admin");

    // Resolve dept
    let deptId = data.departmentId ?? null;
    if (!isAdmin) {
      const { data: me } = await supabase
        .from("profiles")
        .select("department_id")
        .eq("id", userId)
        .maybeSingle();
      const myDept = (me?.department_id as string | null) ?? null;
      if (deptId && myDept && deptId !== myDept)
        throw new Error("Forbidden: cross-department report");
      deptId = myDept;
    }
    if (!deptId) {
      return {
        filters: { ...data, ...range },
        department: null,
        kpis: {
          total: 0,
          done: 0,
          in_progress: 0,
          overdue: 0,
          completion_rate: 0,
          on_time_rate: 0,
          avg_cycle_days: 0,
        },
        leaderboard: [],
        bottlenecks: [],
        collaboration: { sent: 0, received: 0, accepted: 0, declined: 0 },
        funnel: {},
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supa = supabaseAdmin;

    const [deptRow, members, tasksRes, collabsRes] = await Promise.all([
      supa.from("departments").select("id, name_ar, name_en").eq("id", deptId).maybeSingle(),
      supa.from("profiles").select("id, full_name_ar, full_name_en").eq("department_id", deptId),
      supa
        .from("tasks")
        .select(
          "id, status, priority, due_date, completed_at, created_at, assignee_id, progress, title",
        )
        .eq("department_id", deptId)
        .is("parent_task_id", null)
        .gte("created_at", range.from)
        .lte("created_at", range.to),
      supa
        .from("task_collaborators")
        .select("status, invited_by, user_id, tasks!inner(department_id)")
        .eq("tasks.department_id", deptId),
    ]);

    const memberList = (members.data ?? []) as any[];
    const tasks = (tasksRes.data ?? []) as any[];
    const kpis = computeKpis(tasks);

    const totalDone = kpis.done || 1;
    const leaderboard = memberList
      .map((m) => {
        const mine = tasks.filter((t) => t.assignee_id === m.id);
        const doneM = mine.filter((t) => t.status === "done");
        const onTime = doneM.filter(
          (t) => !t.due_date || (t.completed_at && t.completed_at <= t.due_date),
        ).length;
        return {
          user_id: m.id,
          name_ar: m.full_name_ar,
          name_en: m.full_name_en,
          total: mine.length,
          done: doneM.length,
          on_time_rate: pct(onTime, doneM.length),
          contribution_pct: pct(doneM.length, totalDone),
        };
      })
      .sort((a, b) => b.done - a.done);

    const now = Date.now();
    const bottlenecks = tasks
      .filter(
        (t) => t.status === "in_progress" || t.status === "blocked" || t.status === "in_review",
      )
      .map((t) => {
        const days = Math.floor((now - new Date(t.created_at).getTime()) / 86400000);
        const owner = memberList.find((m) => m.id === t.assignee_id);
        return {
          task_id: t.id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          days_in_progress: days,
          owner_name: owner?.full_name_ar ?? owner?.full_name_en ?? null,
        };
      })
      .filter((b) => b.days_in_progress >= 3)
      .sort((a, b) => b.days_in_progress - a.days_in_progress)
      .slice(0, 15);

    const collabs = (collabsRes.data ?? []) as any[];
    const memberSet = new Set(memberList.map((m) => m.id));
    const collaboration = {
      sent: collabs.filter((c) => memberSet.has(c.invited_by)).length,
      received: collabs.filter((c) => memberSet.has(c.user_id)).length,
      accepted: collabs.filter((c) => c.status === "accepted").length,
      declined: collabs.filter((c) => c.status === "declined").length,
    };

    const funnel: Record<string, number> = {};
    for (const t of tasks) funnel[t.status] = (funnel[t.status] ?? 0) + 1;

    return {
      filters: { ...data, ...range },
      department: deptRow.data
        ? { id: deptRow.data.id, name_ar: deptRow.data.name_ar, name_en: deptRow.data.name_en }
        : null,
      kpis,
      leaderboard,
      bottlenecks,
      collaboration,
      funnel,
    };
  });

// ---------- Employee ----------

export const getEmployeeReport = createServerFn({ method: "POST" })
  .middleware([requireRolesMiddleware(MANAGER_PLUS)])
  .inputValidator((d: unknown) => FiltersSchema.parse(d))
  .handler(async ({ data, context }): Promise<EmployeeReportDTO> => {
    const range = clampRange(data);
    if (!data.employeeId) throw new Error("employeeId required");
    const { supabase, userId, roles } = context as any;
    const isAdmin = (roles as string[]).some((r) => r === "admin" || r === "super_admin");

    // Scope check for managers
    if (!isAdmin) {
      const [{ data: me }, { data: emp }] = await Promise.all([
        supabase.from("profiles").select("department_id").eq("id", userId).maybeSingle(),
        supabase.from("profiles").select("department_id").eq("id", data.employeeId).maybeSingle(),
      ]);
      if (!me?.department_id || !emp?.department_id || me.department_id !== emp.department_id) {
        throw new Error("Forbidden: employee outside your department");
      }
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supa = supabaseAdmin;

    const [empRow, tasksRes, contribsRes, approvalsRes, collabsRes] = await Promise.all([
      supa
        .from("profiles")
        .select("id, full_name_ar, full_name_en, department_id, departments(name_ar, name_en)")
        .eq("id", data.employeeId)
        .maybeSingle(),
      supa
        .from("tasks")
        .select("id, title, status, priority, due_date, completed_at, created_at, progress")
        .eq("assignee_id", data.employeeId)
        .gte("created_at", range.from)
        .lte("created_at", range.to)
        .order("created_at", { ascending: false })
        .limit(500),
      supa
        .from("task_contributions")
        .select("id")
        .eq("contributor_id", data.employeeId)
        .gte("created_at", range.from)
        .lte("created_at", range.to),
      supa.from("task_approvals").select("decision").eq("approver_id", data.employeeId),
      supa
        .from("task_collaborators")
        .select("id")
        .eq("user_id", data.employeeId)
        .eq("status", "accepted"),
    ]);

    const tasks = (tasksRes.data ?? []) as any[];
    const kpis = computeKpis(tasks);

    const byMonth = new Map<string, { completed: number; created: number }>();
    const startD = new Date(range.from);
    const endD = new Date(range.to);
    for (
      let d = new Date(startD.getFullYear(), startD.getMonth(), 1);
      d <= endD;
      d.setMonth(d.getMonth() + 1)
    ) {
      byMonth.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, {
        completed: 0,
        created: 0,
      });
    }
    for (const t of tasks) {
      const cm = t.created_at.slice(0, 7);
      const row = byMonth.get(cm) ?? { completed: 0, created: 0 };
      row.created += 1;
      byMonth.set(cm, row);
      if (t.completed_at) {
        const dm = t.completed_at.slice(0, 7);
        const r2 = byMonth.get(dm) ?? { completed: 0, created: 0 };
        r2.completed += 1;
        byMonth.set(dm, r2);
      }
    }
    const productivity = [...byMonth.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, v]) => ({ month, ...v }));

    const taskRows = tasks.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      due_date: t.due_date,
      completed_at: t.completed_at,
      on_time:
        t.status === "done"
          ? !t.due_date
            ? true
            : t.completed_at
              ? t.completed_at <= t.due_date
              : false
          : null,
      progress: t.progress ?? 0,
    }));

    const approvals = (approvalsRes.data ?? []) as { decision: string }[];
    const quality = {
      approved: approvals.filter((a) => a.decision === "approved").length,
      rejected: approvals.filter((a) => a.decision === "rejected").length,
      needs_review: approvals.filter((a) => a.decision === "needs_review").length,
    };

    return {
      filters: { ...data, ...range },
      employee: empRow.data
        ? {
            id: empRow.data.id,
            name_ar: empRow.data.full_name_ar,
            name_en: empRow.data.full_name_en,
            department_id: empRow.data.department_id,
            department_name_ar: (empRow.data as any).departments?.name_ar ?? null,
            department_name_en: (empRow.data as any).departments?.name_en ?? null,
          }
        : null,
      kpis,
      productivity,
      tasks: taskRows,
      quality,
      peer_support: {
        collaborator_tasks: (collabsRes.data ?? []).length,
        contributions: (contribsRes.data ?? []).length,
      },
    };
  });

// ---------- Helpers exposed to client (lists for filters) ----------

export const listReportDepartments = createServerFn({ method: "GET" })
  .middleware([requireRolesMiddleware(MANAGER_PLUS)])
  .handler(async ({ context }) => {
    const { supabase, userId, roles } = context as any;
    const isAdmin = (roles as string[]).some((r) => r === "admin" || r === "super_admin");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (isAdmin) {
      const { data } = await supabaseAdmin
        .from("departments")
        .select("id, name_ar, name_en")
        .order("name_ar");
      return (data ?? []) as Array<{ id: string; name_ar: string; name_en: string }>;
    }
    const { data: me } = await supabase
      .from("profiles")
      .select("department_id, departments(id, name_ar, name_en)")
      .eq("id", userId)
      .maybeSingle();
    const d = (me as any)?.departments;
    return d ? [{ id: d.id, name_ar: d.name_ar, name_en: d.name_en }] : [];
  });

export const listReportEmployees = createServerFn({ method: "POST" })
  .middleware([requireRolesMiddleware(MANAGER_PLUS)])
  .inputValidator((d: unknown) =>
    z.object({ departmentId: z.string().uuid().nullable().optional() }).parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, roles } = context as any;
    const isAdmin = (roles as string[]).some((r) => r === "admin" || r === "super_admin");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let deptId = data.departmentId ?? null;
    if (!isAdmin) {
      const { data: me } = await supabase
        .from("profiles")
        .select("department_id")
        .eq("id", userId)
        .maybeSingle();
      const myDept = (me?.department_id as string | null) ?? null;
      if (deptId && myDept && deptId !== myDept) throw new Error("Forbidden");
      deptId = myDept;
    }
    let q = supabaseAdmin
      .from("profiles")
      .select("id, full_name_ar, full_name_en, department_id")
      .order("full_name_ar");
    if (deptId) q = q.eq("department_id", deptId);
    const { data: rows } = await q;
    return (rows ?? []) as Array<{
      id: string;
      full_name_ar: string | null;
      full_name_en: string | null;
      department_id: string | null;
    }>;
  });
