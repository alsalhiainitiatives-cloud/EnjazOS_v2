import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Users as UsersIcon, X, Network as NetworkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { displayName, initialsOf } from "@/lib/tasks";
import { hasAnyRole, ADMIN_PLUS } from "@/lib/permissions";
import {
  JointTaskDialog,
  type TeamMemberLite,
} from "@/components/team/JointTaskDialog";
import { TeamTaskNetwork } from "@/components/team/TeamTaskNetwork";

export const Route = createFileRoute("/_authenticated/team")({
  head: () => ({ meta: [{ title: "الفريق — إنجاز" }] }),
  component: TeamPage,
});


interface WorkloadRow {
  assignee_id: string | null;
  status: string;
  due_date: string | null;
}

function TeamPage() {
  const { t, lang } = useI18n();
  const { user, profile, roles } = useAuth();
  const isOrgWide = hasAnyRole(roles, ADMIN_PLUS);

  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [jointOpen, setJointOpen] = useState(false);
  const [subTab, setSubTab] = useState<"members" | "workspaces">("members");
  const [wsDept, setWsDept] = useState<string>("all");
  const [wsTask, setWsTask] = useState<string>("all");

  const { data: workspaceTasks = [] } = useQuery({
    queryKey: ["team-ws-tasks-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("id, title, department_id")
        .neq("status", "cancelled")
        .is("parent_task_id", null)
        .order("updated_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });


  const { data: departments } = useQuery({
    queryKey: ["departments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("departments")
        .select("id, name_ar, name_en")
        .order("name_ar");
      if (error) throw error;
      return data ?? [];
    },
  });

  const deptMap = useMemo(() => {
    const m = new Map<string, { name_ar: string; name_en: string }>();
    (departments ?? []).forEach((d) => m.set(d.id, d));
    return m;
  }, [departments]);

  const { data: members = [], isLoading } = useQuery({
    queryKey: ["team-members", isOrgWide, profile?.department_id],
    queryFn: async () => {
      let q = supabase
        .from("profiles")
        .select("id, full_name_ar, full_name_en, email, avatar_url, department_id, job_title_ar, job_title_en, status")
        .eq("status", "active")
        .order("full_name_ar");
      if (!isOrgWide && profile?.department_id) {
        q = q.eq("department_id", profile.department_id);
      } else if (!isOrgWide && !profile?.department_id) {
        // employee/manager without a department: show only self
        q = q.eq("id", user?.id ?? "");
      }
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as (TeamMemberLite & {
        job_title_ar: string | null;
        job_title_en: string | null;
      })[];
    },
    enabled: !!user,
  });

  const { data: workload = [] } = useQuery<WorkloadRow[]>({
    queryKey: ["team-workload", isOrgWide, profile?.department_id],
    queryFn: async () => {
      // RLS limits what we can see; this is fine — we count what's visible.
      const { data, error } = await supabase
        .from("tasks")
        .select("assignee_id, status, due_date")
        .neq("status", "cancelled");
      if (error) throw error;
      return (data ?? []) as WorkloadRow[];
    },
    enabled: !!user,
  });

  const workloadByUser = useMemo(() => {
    const now = Date.now();
    const m = new Map<
      string,
      { active: number; inProgress: number; overdue: number }
    >();
    for (const w of workload) {
      if (!w.assignee_id) continue;
      const cur =
        m.get(w.assignee_id) ?? { active: 0, inProgress: 0, overdue: 0 };
      if (w.status !== "done") cur.active++;
      if (w.status === "in_progress") cur.inProgress++;
      if (
        w.due_date &&
        new Date(w.due_date).getTime() < now &&
        w.status !== "done"
      ) {
        cur.overdue++;
      }
      m.set(w.assignee_id, cur);
    }
    return m;
  }, [workload]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (deptFilter !== "all" && m.department_id !== deptFilter) return false;
      if (!q) return true;
      const name =
        `${m.full_name_ar ?? ""} ${m.full_name_en ?? ""} ${m.email}`.toLowerCase();
      return name.includes(q);
    });
  }, [members, search, deptFilter]);

  const toggle = (id: string) => {
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map((m) => m.id)));
  };

  const selectedMembers = useMemo(
    () => members.filter((m) => selected.has(m.id)),
    [members, selected],
  );

  const scopeDepartmentId = isOrgWide
    ? deptFilter === "all"
      ? null
      : deptFilter
    : profile?.department_id ?? null;
  const networkScopeDepartmentId = !isOrgWide && !profile ? undefined : scopeDepartmentId;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("team.title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isOrgWide ? t("team.subtitle_admin") : t("team.subtitle_dept")}
          </p>
        </div>
        <Button
          onClick={() => setJointOpen(true)}
          disabled={selected.size === 0}
        >
          <Plus className="size-4 me-1" />
          {t("team.create_joint")}
          {selected.size > 0 && (
            <Badge variant="secondary" className="ms-2">
              {selected.size}
            </Badge>
          )}
        </Button>
      </div>

      <Tabs value={subTab} onValueChange={(v) => setSubTab(v as typeof subTab)}>
        <TabsList className="h-10">
          <TabsTrigger value="members" className="gap-2">
            <UsersIcon className="size-4" />
            {t("team.tab.members")}
          </TabsTrigger>
          <TabsTrigger value="workspaces" className="gap-2">
            <NetworkIcon className="size-4" />
            {t("team.tab.workspaces")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="members" className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="absolute top-1/2 -translate-y-1/2 start-3 size-4 text-muted-foreground" />
              <Input
                placeholder={t("team.search_ph")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="ps-9"
              />
            </div>
            {isOrgWide && (
              <Select value={deptFilter} onValueChange={setDeptFilter}>
                <SelectTrigger className="w-[220px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("team.filter.dept")}</SelectItem>
                  {(departments ?? []).map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {lang === "ar" ? d.name_ar : d.name_en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {selected.size > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
                <X className="size-4 me-1" />
                {t("team.clear_selection")}
              </Button>
            )}
          </div>

          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <Table>

          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={
                    filtered.length > 0 && selected.size === filtered.length
                  }
                  onCheckedChange={toggleAll}
                  aria-label="select all"
                />
              </TableHead>
              <TableHead>{t("team.col.member")}</TableHead>
              <TableHead>{t("team.col.department")}</TableHead>
              <TableHead className="text-center">
                {t("team.col.active")}
              </TableHead>
              <TableHead className="text-center">
                {t("team.col.in_progress")}
              </TableHead>
              <TableHead className="text-center">
                {t("team.col.overdue")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!isLoading && filtered.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-center text-sm text-muted-foreground py-10"
                >
                  <UsersIcon className="size-6 mx-auto mb-2 opacity-50" />
                  {t("team.empty")}
                </TableCell>
              </TableRow>
            )}
            {filtered.map((m) => {
              const name = displayName(m, lang) || m.email;
              const dept = m.department_id
                ? deptMap.get(m.department_id)
                : null;
              const title = lang === "ar" ? m.job_title_ar : m.job_title_en;
              const wl =
                workloadByUser.get(m.id) ?? {
                  active: 0,
                  inProgress: 0,
                  overdue: 0,
                };
              return (
                <TableRow
                  key={m.id}
                  data-state={selected.has(m.id) ? "selected" : undefined}
                >
                  <TableCell>
                    <Checkbox
                      checked={selected.has(m.id)}
                      onCheckedChange={() => toggle(m.id)}
                      aria-label={`select ${name}`}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="size-9">
                        {m.avatar_url && (
                          <AvatarImage src={m.avatar_url} alt={name} />
                        )}
                        <AvatarFallback className="bg-primary-soft text-primary text-xs font-semibold">
                          {initialsOf(name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {name}
                        </div>
                        {title && (
                          <div className="text-xs text-muted-foreground truncate">
                            {title}
                          </div>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">
                    {dept
                      ? lang === "ar"
                        ? dept.name_ar
                        : dept.name_en
                      : t("team.no_dept")}
                  </TableCell>
                  <TableCell className="text-center font-medium">
                    {wl.active}
                  </TableCell>
                  <TableCell className="text-center">
                    {wl.inProgress > 0 ? (
                      <Badge variant="outline" className="text-info border-info/30 bg-info/10">
                        {wl.inProgress}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {wl.overdue > 0 ? (
                      <Badge
                        variant="outline"
                        className="text-destructive border-destructive/30 bg-destructive/10"
                      >
                        {wl.overdue}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
            </Table>
          </div>


          {selected.size === 0 && (
            <p className="text-xs text-muted-foreground">{t("team.select_hint")}</p>
          )}
        </TabsContent>

        <TabsContent value="workspaces" className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select value={wsTask} onValueChange={setWsTask}>
              <SelectTrigger className="w-[260px]">
                <SelectValue placeholder={t("team.ws.filter_task")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("team.ws.all_tasks")}</SelectItem>
                {workspaceTasks
                  .filter((tk) => (wsDept === "all" ? true : tk.department_id === wsDept))
                  .map((tk) => (
                    <SelectItem key={tk.id} value={tk.id}>
                      {tk.title}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Select value={wsDept} onValueChange={(v) => { setWsDept(v); setWsTask("all"); }}>
              <SelectTrigger className="w-[220px]">
                <SelectValue placeholder={t("team.ws.filter_dept")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("team.ws.all_depts")}</SelectItem>
                {(departments ?? []).map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {lang === "ar" ? d.name_ar : d.name_en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(wsTask !== "all" || wsDept !== "all") && (
              <Button variant="ghost" size="sm" onClick={() => { setWsTask("all"); setWsDept("all"); }}>
                <X className="size-4 me-1" />
                {t("team.clear_selection")}
              </Button>
            )}
          </div>

          <TeamTaskNetwork
            scopeDepartmentId={wsDept === "all" ? networkScopeDepartmentId : wsDept}
            taskIds={wsTask === "all" ? null : [wsTask]}
          />
        </TabsContent>
      </Tabs>

      <JointTaskDialog
        open={jointOpen}
        onOpenChange={setJointOpen}
        initialMembers={selectedMembers}
        scopeDepartmentId={scopeDepartmentId}
        allMembers={members}
      />
    </div>

  );
}
