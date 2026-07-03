import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireRolesMiddleware } from "@/integrations/supabase/role-middleware";
import { SUPER_ONLY, ADMIN_PLUS, MANAGER_PLUS } from "@/lib/permissions";

// ---------- shared types ----------

export type SystemAdminDTO = {
  users: { total: number; active_30d: number; by_role: Record<string, number>; suspended: number };
  security: { pending_invites: number; declined_invites: number };
  recentActivity: Array<{
    id: string;
    kind: string;
    actor_name: string | null;
    task_title: string | null;
    at: string;
  }>;
  notifications: { unread_total: number };
  modules: { tasks: number; departments: number; comments: number; evidence: number };
};

export type ExecutiveDTO = {
  perfIndex: { current_pct: number; prev_pct: number; delta: number };
  departments: Array<{
    id: string;
    name_ar: string;
    name_en: string;
    total: number;
    done: number;
    in_progress: number;
    delayed: number;
    success_rate: number;
  }>;
  projects: { active: number; completed: number; delayed: number; draft: number };
  workforce: {
    top_performers: Array<{
      user_id: string;
      name_ar: string | null;
      name_en: string | null;
      done: number;
      total: number;
      rate: number;
    }>;
    productivity_pct: number;
    headcount: number;
  };
  hiddenContributions: Array<{
    user_id: string;
    name_ar: string | null;
    name_en: string | null;
    support_count: number;
    contributions: number;
  }>;
  bottlenecks: Array<{
    task_id: string;
    title: string;
    days_overdue: number;
    owner_name: string | null;
    dept_name_ar: string | null;
    dept_name_en: string | null;
    priority: string;
  }>;
};

export type DepartmentDTO = {
  department: { id: string; name_ar: string; name_en: string } | null;
  kpis: { success_rate: number; on_time_rate: number; avg_progress: number; active_tasks: number };
  workload: Array<{
    user_id: string;
    name_ar: string | null;
    name_en: string | null;
    active: number;
    overdue: number;
    done_30d: number;
    load_level: "over" | "balanced" | "under";
  }>;
  funnel: { todo: number; in_progress: number; in_review: number; done: number };
  members: Array<{
    user_id: string;
    name_ar: string | null;
    name_en: string | null;
    completion_rate: number;
    on_time_rate: number;
    total: number;
  }>;
};

export type EmployeeDTO = {
  scorecard: {
    month_pct: number;
    quarter_pct: number;
    year_pct: number;
    trend: Array<{ label: string; value: number }>;
  };
  timeline: {
    past: Array<TaskBrief>;
    current: Array<TaskBrief>;
    future: Array<TaskBrief>;
  };
  focus: { today: Array<TaskBrief>; week: Array<TaskBrief>; next_deadline: string | null };
  contribution: {
    rank_in_dept: number | null;
    dept_size: number;
    contributions_count: number;
    share_pct: number;
  };
};

type TaskBrief = {
  id: string;
  title: string;
  status: string;
  priority: string;
  due_date: string | null;
  progress: number;
};

// ---------- helpers ----------

const nowIso = () => new Date().toISOString();
const daysAgoIso = (d: number) => new Date(Date.now() - d * 86400000).toISOString();
const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));

// ---------- System Admin ----------

export const getSystemAdminMetrics = createServerFn({ method: "GET" })
  .middleware([requireRolesMiddleware(SUPER_ONLY)])
  .handler(async ({ context }): Promise<SystemAdminDTO> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supa = supabaseAdmin;

    const [
      profilesCount,
      suspendedCount,
      roles,
      tasksCount,
      deptsCount,
      commentsCount,
      evidenceCount,
      pendingInv,
      declinedInv,
      activity,
      unreadNotif,
      activeUsers,
    ] = await Promise.all([
      supa.from("profiles").select("id", { count: "exact", head: true }),
      supa.from("profiles").select("id", { count: "exact", head: true }).eq("status", "suspended"),
      supa.from("user_roles").select("role"),
      supa.from("tasks").select("id", { count: "exact", head: true }),
      supa.from("departments").select("id", { count: "exact", head: true }),
      supa.from("task_comments").select("id", { count: "exact", head: true }),
      supa.from("task_evidence").select("id", { count: "exact", head: true }),
      supa
        .from("task_collaborators")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
      supa
        .from("task_collaborators")
        .select("id", { count: "exact", head: true })
        .eq("status", "declined"),
      supa
        .from("task_activity")
        .select(
          "id, kind, created_at, actor_id, task_id, profiles:profiles!task_activity_actor_id_fkey(full_name_ar, full_name_en), tasks(title)",
        )
        .order("created_at", { ascending: false })
        .limit(15),
      supa.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
      supa.from("profiles").select("id").gte("updated_at", daysAgoIso(30)),
    ]);

    const by_role: Record<string, number> = { super_admin: 0, admin: 0, manager: 0, employee: 0 };
    for (const r of (roles.data ?? []) as { role: string }[]) {
      by_role[r.role] = (by_role[r.role] ?? 0) + 1;
    }

    return {
      users: {
        total: profilesCount.count ?? 0,
        active_30d: (activeUsers.data ?? []).length,
        by_role,
        suspended: suspendedCount.count ?? 0,
      },
      security: {
        pending_invites: pendingInv.count ?? 0,
        declined_invites: declinedInv.count ?? 0,
      },
      recentActivity: ((activity.data ?? []) as any[]).map((a) => ({
        id: a.id,
        kind: a.kind,
        actor_name: a.profiles?.full_name_ar ?? a.profiles?.full_name_en ?? null,
        task_title: a.tasks?.title ?? null,
        at: a.created_at,
      })),
      notifications: { unread_total: unreadNotif.count ?? 0 },
      modules: {
        tasks: tasksCount.count ?? 0,
        departments: deptsCount.count ?? 0,
        comments: commentsCount.count ?? 0,
        evidence: evidenceCount.count ?? 0,
      },
    };
  });

// ---------- Executive ----------

export const getExecutiveMetrics = createServerFn({ method: "GET" })
  .middleware([requireRolesMiddleware(ADMIN_PLUS)])
  .handler(async (): Promise<ExecutiveDTO> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supa = supabaseAdmin;

    const now = new Date();
    const startThis = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const startPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();

    const [allTasks, depts, profiles, collabs, contribs] = await Promise.all([
      supa
        .from("tasks")
        .select(
          "id, status, priority, due_date, completed_at, created_at, department_id, assignee_id, title, created_by",
        )
        .is("parent_task_id", null),
      supa.from("departments").select("id, name_ar, name_en"),
      supa.from("profiles").select("id, full_name_ar, full_name_en, department_id, status"),
      supa.from("task_collaborators").select("user_id, status").eq("status", "accepted"),
      supa.from("task_contributions").select("contributor_id"),
    ]);

    const tasks = (allTasks.data ?? []) as any[];
    const deptList = (depts.data ?? []) as any[];
    const profileList = (profiles.data ?? []) as any[];
    const profById = new Map(profileList.map((p) => [p.id, p]));

    // Performance index = done / total this period
    const thisPeriod = tasks.filter((t) => t.created_at >= startThis);
    const prevPeriod = tasks.filter((t) => t.created_at >= startPrev && t.created_at < startThis);
    const current_pct = pct(
      thisPeriod.filter((t) => t.status === "done").length,
      thisPeriod.length,
    );
    const prev_pct = pct(prevPeriod.filter((t) => t.status === "done").length, prevPeriod.length);

    // Department matrix
    const isDelayed = (t: any) =>
      t.status !== "done" && t.status !== "cancelled" && t.due_date && t.due_date < nowIso();
    const departments = deptList.map((d) => {
      const dt = tasks.filter((t) => t.department_id === d.id);
      const done = dt.filter((t) => t.status === "done").length;
      const in_progress = dt.filter(
        (t) => t.status === "in_progress" || t.status === "in_review",
      ).length;
      const delayed = dt.filter(isDelayed).length;
      return {
        id: d.id,
        name_ar: d.name_ar,
        name_en: d.name_en,
        total: dt.length,
        done,
        in_progress,
        delayed,
        success_rate: pct(done, dt.length),
      };
    });

    // Projects = task counts by status (treat top-level tasks as "initiatives")
    const projects = {
      active: tasks.filter((t) => t.status === "in_progress" || t.status === "in_review").length,
      completed: tasks.filter((t) => t.status === "done").length,
      delayed: tasks.filter(isDelayed).length,
      draft: tasks.filter((t) => t.status === "draft" || t.status === "todo").length,
    };

    // Top performers (by completion)
    const perAssignee = new Map<string, { done: number; total: number }>();
    for (const t of tasks) {
      if (!t.assignee_id) continue;
      const row = perAssignee.get(t.assignee_id) ?? { done: 0, total: 0 };
      row.total += 1;
      if (t.status === "done") row.done += 1;
      perAssignee.set(t.assignee_id, row);
    }
    const top_performers = [...perAssignee.entries()]
      .map(([user_id, r]) => {
        const p = profById.get(user_id);
        return {
          user_id,
          name_ar: p?.full_name_ar ?? null,
          name_en: p?.full_name_en ?? null,
          done: r.done,
          total: r.total,
          rate: pct(r.done, r.total),
        };
      })
      .filter((p) => p.total >= 2)
      .sort((a, b) => b.rate - a.rate || b.done - a.done)
      .slice(0, 5);

    const productivity_pct = pct(tasks.filter((t) => t.status === "done").length, tasks.length);

    // Hidden contributions = accepted collaborator invites + contribution records (the silent helpers)
    const supportPerUser = new Map<string, number>();
    for (const c of (collabs.data ?? []) as { user_id: string }[]) {
      supportPerUser.set(c.user_id, (supportPerUser.get(c.user_id) ?? 0) + 1);
    }
    const contribPerUser = new Map<string, number>();
    for (const c of (contribs.data ?? []) as { contributor_id: string }[]) {
      contribPerUser.set(c.contributor_id, (contribPerUser.get(c.contributor_id) ?? 0) + 1);
    }
    const allHelperIds = new Set<string>([...supportPerUser.keys(), ...contribPerUser.keys()]);
    const hiddenContributions = [...allHelperIds]
      .map((id) => {
        const p = profById.get(id);
        return {
          user_id: id,
          name_ar: p?.full_name_ar ?? null,
          name_en: p?.full_name_en ?? null,
          support_count: supportPerUser.get(id) ?? 0,
          contributions: contribPerUser.get(id) ?? 0,
        };
      })
      .sort((a, b) => b.support_count + b.contributions - (a.support_count + a.contributions))
      .slice(0, 6);

    // Bottlenecks
    const bottlenecks = tasks
      .filter(isDelayed)
      .map((t) => {
        const dept = deptList.find((d) => d.id === t.department_id);
        const owner = profById.get(t.assignee_id);
        const days = t.due_date
          ? Math.floor((Date.now() - new Date(t.due_date).getTime()) / 86400000)
          : 0;
        return {
          task_id: t.id,
          title: t.title,
          days_overdue: days,
          owner_name: owner?.full_name_ar ?? owner?.full_name_en ?? null,
          dept_name_ar: dept?.name_ar ?? null,
          dept_name_en: dept?.name_en ?? null,
          priority: t.priority,
        };
      })
      .sort((a, b) => b.days_overdue - a.days_overdue)
      .slice(0, 6);

    return {
      perfIndex: { current_pct, prev_pct, delta: current_pct - prev_pct },
      departments: departments.sort((a, b) => b.success_rate - a.success_rate),
      projects,
      workforce: {
        top_performers,
        productivity_pct,
        headcount: profileList.filter((p) => p.status === "active").length,
      },
      hiddenContributions,
      bottlenecks,
    };
  });

// ---------- Department ----------

export const getDepartmentMetrics = createServerFn({ method: "POST" })
  .middleware([requireRolesMiddleware(MANAGER_PLUS)])
  .inputValidator((d: unknown) =>
    z.object({ departmentId: z.string().uuid().nullable().optional() }).parse(d ?? {}),
  )
  .handler(async ({ data, context }): Promise<DepartmentDTO> => {
    // Resolve dept: explicit OR caller's profile dept.
    // SECURITY: managers are clamped to their own department (mirrors
    // getDepartmentReport) — this handler queries with the service-role
    // client, so scope MUST be enforced here.
    let deptId = data.departmentId ?? null;
    const { supabase, userId, roles } = context as typeof context & { roles: string[] };
    const isAdmin = (roles ?? []).some((r) => r === "admin" || r === "super_admin");
    if (!isAdmin) {
      const { data: me } = await supabase
        .from("profiles")
        .select("department_id")
        .eq("id", userId)
        .maybeSingle();
      const myDept = (me?.department_id as string | null) ?? null;
      if (deptId && myDept && deptId !== myDept) {
        throw new Error("Forbidden: cross-department metrics");
      }
      deptId = myDept;
    } else if (!deptId) {
      const { data: me } = await supabase
        .from("profiles")
        .select("department_id")
        .eq("id", userId)
        .maybeSingle();
      deptId = (me?.department_id as string | null) ?? null;
    }
    if (!deptId) {
      return {
        department: null,
        kpis: { success_rate: 0, on_time_rate: 0, avg_progress: 0, active_tasks: 0 },
        workload: [],
        funnel: { todo: 0, in_progress: 0, in_review: 0, done: 0 },
        members: [],
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supa = supabaseAdmin;

    const [deptRow, members, tasks] = await Promise.all([
      supa.from("departments").select("id, name_ar, name_en").eq("id", deptId).maybeSingle(),
      supa.from("profiles").select("id, full_name_ar, full_name_en").eq("department_id", deptId),
      supa
        .from("tasks")
        .select("id, status, priority, due_date, completed_at, progress, assignee_id, created_at")
        .eq("department_id", deptId)
        .is("parent_task_id", null),
    ]);

    const memberList = (members.data ?? []) as any[];
    const taskList = (tasks.data ?? []) as any[];

    const done = taskList.filter((t) => t.status === "done");
    const active = taskList.filter((t) => ["todo", "in_progress", "in_review"].includes(t.status));
    const onTimeDone = done.filter(
      (t) => !t.due_date || (t.completed_at && t.completed_at <= t.due_date),
    );
    const avgProgress =
      taskList.length === 0
        ? 0
        : Math.round(taskList.reduce((s, t) => s + (t.progress ?? 0), 0) / taskList.length);

    const funnel = {
      todo: taskList.filter((t) => t.status === "todo").length,
      in_progress: taskList.filter((t) => t.status === "in_progress").length,
      in_review: taskList.filter((t) => t.status === "in_review").length,
      done: done.length,
    };

    const workload = memberList.map((m) => {
      const mine = taskList.filter((t) => t.assignee_id === m.id);
      const activeC = mine.filter((t) =>
        ["todo", "in_progress", "in_review"].includes(t.status),
      ).length;
      const overdue = mine.filter(
        (t) =>
          t.due_date && t.status !== "done" && t.status !== "cancelled" && t.due_date < nowIso(),
      ).length;
      const done30 = mine.filter(
        (t) => t.status === "done" && t.completed_at && t.completed_at >= daysAgoIso(30),
      ).length;
      let load_level: "over" | "balanced" | "under" = "balanced";
      if (activeC > 7 || overdue > 2) load_level = "over";
      else if (activeC === 0) load_level = "under";
      return {
        user_id: m.id,
        name_ar: m.full_name_ar,
        name_en: m.full_name_en,
        active: activeC,
        overdue,
        done_30d: done30,
        load_level,
      };
    });

    const membersOut = memberList.map((m) => {
      const mine = taskList.filter((t) => t.assignee_id === m.id);
      const doneM = mine.filter((t) => t.status === "done");
      const onTimeM = doneM.filter(
        (t) => !t.due_date || (t.completed_at && t.completed_at <= t.due_date),
      );
      return {
        user_id: m.id,
        name_ar: m.full_name_ar,
        name_en: m.full_name_en,
        completion_rate: pct(doneM.length, mine.length),
        on_time_rate: pct(onTimeM.length, doneM.length),
        total: mine.length,
      };
    });

    return {
      department: deptRow.data
        ? { id: deptRow.data.id, name_ar: deptRow.data.name_ar, name_en: deptRow.data.name_en }
        : null,
      kpis: {
        success_rate: pct(done.length, taskList.length),
        on_time_rate: pct(onTimeDone.length, done.length),
        avg_progress: avgProgress,
        active_tasks: active.length,
      },
      workload: workload.sort((a, b) => b.active - a.active),
      funnel,
      members: membersOut.sort((a, b) => b.completion_rate - a.completion_rate),
    };
  });

// ---------- Employee ----------

export const getEmployeeMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<EmployeeDTO> => {
    const { supabase, userId } = context;
    const now = new Date();
    const yStart = new Date(now.getFullYear(), 0, 1).toISOString();
    const qStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1).toISOString();
    const mStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const weekEnd = new Date(Date.now() + 7 * 86400000).toISOString();
    const todayEnd = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
    ).toISOString();

    const [mineRes, contribRes, profRes] = await Promise.all([
      supabase
        .from("tasks")
        .select("id, title, status, priority, due_date, progress, completed_at, created_at")
        .eq("assignee_id", userId)
        .order("due_date", { ascending: true, nullsFirst: false }),
      supabase.from("task_contributions").select("id").eq("contributor_id", userId),
      supabase.from("profiles").select("department_id").eq("id", userId).maybeSingle(),
    ]);

    const mine = (mineRes.data ?? []) as any[];
    const contribCount = (contribRes.data ?? []).length;
    const deptId = (profRes.data?.department_id as string | null) ?? null;

    const within = (iso: string | null, fromIso: string) => iso !== null && iso >= fromIso;
    const rate = (from: string) => {
      const inPeriod = mine.filter((t) => within(t.created_at, from));
      return pct(inPeriod.filter((t) => t.status === "done").length, inPeriod.length);
    };

    // Trend: last 6 months completion %
    const trend: Array<{ label: string; value: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const next = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const inPeriod = mine.filter(
        (t) => t.created_at >= d.toISOString() && t.created_at < next.toISOString(),
      );
      trend.push({
        label: d.toLocaleDateString("en", { month: "short" }),
        value: pct(inPeriod.filter((t) => t.status === "done").length, inPeriod.length),
      });
    }

    const brief = (t: any): TaskBrief => ({
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      due_date: t.due_date,
      progress: t.progress ?? 0,
    });

    const past = mine
      .filter((t) => t.status === "done" || t.status === "cancelled")
      .slice(0, 10)
      .map(brief);
    const current = mine
      .filter((t) => ["todo", "in_progress", "in_review", "draft"].includes(t.status))
      .slice(0, 10)
      .map(brief);
    const future = mine
      .filter((t) => t.due_date && t.due_date > nowIso() && t.status !== "done")
      .slice(0, 10)
      .map(brief);

    const today = mine
      .filter(
        (t) =>
          t.due_date && t.due_date <= todayEnd && t.status !== "done" && t.status !== "cancelled",
      )
      .map(brief);
    const week = mine
      .filter(
        (t) => t.due_date && t.due_date > todayEnd && t.due_date <= weekEnd && t.status !== "done",
      )
      .map(brief);
    const next_deadline =
      mine.find((t) => t.due_date && t.status !== "done" && t.status !== "cancelled")?.due_date ??
      null;

    // Rank in dept by done count
    let rank_in_dept: number | null = null;
    let dept_size = 0;
    if (deptId) {
      const { data: deptMembers } = await supabase
        .from("profiles")
        .select("id")
        .eq("department_id", deptId);
      const memberIds = ((deptMembers ?? []) as { id: string }[]).map((p) => p.id);
      dept_size = memberIds.length;
      if (memberIds.length > 0) {
        const { data: deptTasks } = await supabase
          .from("tasks")
          .select("assignee_id, status")
          .in("assignee_id", memberIds);
        const doneByUser = new Map<string, number>();
        for (const t of (deptTasks ?? []) as any[]) {
          if (t.status === "done" && t.assignee_id) {
            doneByUser.set(t.assignee_id, (doneByUser.get(t.assignee_id) ?? 0) + 1);
          }
        }
        const ranked = [...doneByUser.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
        const idx = ranked.indexOf(userId);
        rank_in_dept = idx >= 0 ? idx + 1 : null;
      }
    }

    const share_pct = pct(
      contribCount + mine.filter((t) => t.status === "done").length,
      Math.max(mine.length, 1) + contribCount,
    );

    return {
      scorecard: {
        month_pct: rate(mStart),
        quarter_pct: rate(qStart),
        year_pct: rate(yStart),
        trend,
      },
      timeline: { past, current, future },
      focus: { today, week, next_deadline },
      contribution: { rank_in_dept, dept_size, contributions_count: contribCount, share_pct },
    };
  });
