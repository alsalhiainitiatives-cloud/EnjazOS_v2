import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus, LayoutList, Columns3, Calendar, User as UserIcon, Users, Building2, Globe2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useI18n, formatDate, type DictKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { fetchTasksWithScope, displayName, initialsOf, TASK_STATUSES, TASK_PRIORITIES, type TaskStatus, type ScopedTask } from "@/lib/tasks";
import { StatusBadge, PriorityBadge } from "@/components/tasks/TaskBadge";
import { TaskFormDialog } from "@/components/tasks/TaskFormDialog";
import { TaskDetailSheet } from "@/components/tasks/TaskDetailSheet";

export const Route = createFileRoute("/_authenticated/tasks")({
  head: () => ({ meta: [{ title: "المهام — إنجاز" }] }),
  component: TasksPage,
});

function TasksPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();

  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [view, setView] = useState<"list" | "board">("list");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [scope, setScope] = useState<"all" | "direct" | "supporting" | "others">("direct");

  const { data, isLoading } = useQuery({
    queryKey: ["tasks", user?.id],
    queryFn: () => fetchTasksWithScope(user!.id),
    enabled: !!user,
  });

  // Tasks visible at all: exclude pending-only invites (those belong in /inbox)
  const visible = useMemo(
    () => (data ?? []).filter((t) => t.my_scope !== "pending_invite"),
    [data],
  );

  const counts = useMemo(() => ({
    all: visible.length,
    direct: visible.filter((t) => t.my_scope === "direct").length,
    supporting: visible.filter((t) => t.my_scope === "supporting").length,
    others: visible.filter((t) => t.my_scope === "others").length,
  }), [visible]);

  const tasks = useMemo(() => {
    return visible.filter((t) => {
      if (scope !== "all" && t.my_scope !== scope) return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        if (!t.title.toLowerCase().includes(q) && !(t.description ?? "").toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [visible, scope, statusFilter, priorityFilter, search]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{t("tasks.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("tasks.subtitle")}</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" /> {t("tasks.new")}
        </Button>
      </header>

      {/* Scope tabs: direct · supporting · others · organization */}
      <Tabs value={scope} onValueChange={(v) => setScope(v as typeof scope)}>
        <TabsList className="h-10 flex-wrap">
          <TabsTrigger value="direct" className="gap-2">
            <UserIcon className="size-4" /> {t("tasks.scope.direct")}
            <Badge variant="secondary" className="ms-1 h-5 px-1.5 text-[10px]">{counts.direct}</Badge>
          </TabsTrigger>
          <TabsTrigger value="supporting" className="gap-2">
            <Users className="size-4" /> {t("tasks.scope.supporting")}
            <Badge variant="secondary" className="ms-1 h-5 px-1.5 text-[10px]">{counts.supporting}</Badge>
          </TabsTrigger>
          <TabsTrigger value="others" className="gap-2">
            <Building2 className="size-4" /> {t("tasks.scope.others")}
            <Badge variant="secondary" className="ms-1 h-5 px-1.5 text-[10px]">{counts.others}</Badge>
          </TabsTrigger>
          <TabsTrigger value="all" className="gap-2">
            <Globe2 className="size-4" /> {t("tasks.scope.all")}
            <Badge variant="secondary" className="ms-1 h-5 px-1.5 text-[10px]">{counts.all}</Badge>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Filters */}
      <div className="surface-card flex flex-wrap items-center gap-3 p-3">
        <Input
          placeholder={t("common.search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-9 max-w-xs"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("tasks.filter.status")}</SelectItem>
            {TASK_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>{t(`tasks.status.${s}` as DictKey)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("tasks.filter.priority")}</SelectItem>
            {TASK_PRIORITIES.map((p) => (
              <SelectItem key={p} value={p}>{t(`tasks.priority.${p}` as DictKey)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="ms-auto">
          <Tabs value={view} onValueChange={(v) => setView(v as "list" | "board")}>
            <TabsList className="h-9">
              <TabsTrigger value="list" className="gap-1.5"><LayoutList className="size-4" />{t("tasks.view.list")}</TabsTrigger>
              <TabsTrigger value="board" className="gap-1.5"><Columns3 className="size-4" />{t("tasks.view.board")}</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {isLoading ? (
        <div className="surface-card py-16 text-center text-sm text-muted-foreground">{t("common.loading")}</div>
      ) : tasks.length === 0 ? (
        <EmptyState onCreate={() => setCreateOpen(true)} />
      ) : view === "list" ? (
        <ListView tasks={tasks} onOpen={setDetailId} />
      ) : (
        <BoardView tasks={tasks} onOpen={setDetailId} />
      )}

      <TaskFormDialog open={createOpen} onOpenChange={setCreateOpen} />
      <TaskDetailSheet taskId={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}

function EmptyState({ onCreate }: { onCreate: () => void }) {
  const { t } = useI18n();
  return (
    <div className="surface-card flex flex-col items-center justify-center px-8 py-20 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <LayoutList className="size-7" />
      </div>
      <h2 className="mt-5 text-xl font-semibold">{t("tasks.empty.title")}</h2>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{t("tasks.empty.desc")}</p>
      <Button className="mt-5" onClick={onCreate}><Plus className="size-4" /> {t("tasks.new")}</Button>
    </div>
  );
}

function ListView({ tasks, onOpen }: { tasks: ScopedTask[]; onOpen: (id: string) => void }) {
  const { t, lang } = useI18n();
  return (
    <div className="surface-card overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("tasks.field_title")}</TableHead>
            <TableHead className="w-36">{t("tasks.field_status")}</TableHead>
            <TableHead className="w-32">{t("tasks.field_priority")}</TableHead>
            <TableHead className="w-48">{t("tasks.field_assignee")}</TableHead>
            <TableHead className="w-36">{t("tasks.field_due")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tasks.map((task) => (
            <TableRow key={task.id} className="cursor-pointer" onClick={() => onOpen(task.id)}>
              <TableCell className="font-medium">
                <div className="flex items-center gap-2">
                  <span>{task.title}</span>
                  {task.my_scope === "supporting" && (
                    <Badge variant="outline" className="h-5 gap-1 px-1.5 text-[10px]">
                      <Users className="size-3" /> {t("tasks.scope.supporting")}
                    </Badge>
                  )}
                </div>
                {task.description && (
                  <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{task.description}</div>
                )}
              </TableCell>
              <TableCell><StatusBadge status={task.status} /></TableCell>
              <TableCell><PriorityBadge priority={task.priority} /></TableCell>
              <TableCell>
                {task.assignee ? (
                  <div className="flex items-center gap-2">
                    <Avatar className="size-6">
                      {task.assignee.avatar_url && <AvatarImage src={task.assignee.avatar_url} />}
                      <AvatarFallback className="bg-primary-soft text-primary text-[10px]">
                        {initialsOf(displayName(task.assignee, lang))}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm">{displayName(task.assignee, lang)}</span>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="text-sm">
                {task.due_date ? (
                  <DueChip dateStr={task.due_date} />
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function DueChip({ dateStr }: { dateStr: string }) {
  const { lang, t } = useI18n();
  const d = new Date(dateStr);
  const now = new Date();
  const dayMs = 86400000;
  const today = Math.floor(now.getTime() / dayMs);
  const that = Math.floor(d.getTime() / dayMs);
  const diff = that - today;
  let tone = "text-foreground";
  let label = formatDate(d, lang);
  if (diff < 0) { tone = "text-destructive"; label = `${t("tasks.overdue")} · ${label}`; }
  else if (diff === 0) { tone = "text-warning"; label = t("tasks.due_today"); }
  else if (diff === 1) { tone = "text-warning"; label = t("tasks.due_tomorrow"); }
  return <span className={`inline-flex items-center gap-1 ${tone}`}><Calendar className="size-3.5" />{label}</span>;
}

function BoardView({ tasks, onOpen }: { tasks: ScopedTask[]; onOpen: (id: string) => void }) {
  const { t, lang } = useI18n();
  const grouped: Record<TaskStatus, ScopedTask[]> = {
    draft: [], todo: [], in_progress: [], in_review: [], revision_requested: [], done: [], cancelled: [],
  };
  for (const x of tasks) grouped[x.status].push(x);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
      {TASK_STATUSES.map((s) => (
        <div key={s} className="surface-card flex flex-col">
          <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
            <div className="flex items-center gap-2">
              <StatusBadge status={s} />
              <span className="text-xs text-muted-foreground">{grouped[s].length}</span>
            </div>
          </div>
          <div className="flex-1 space-y-2 p-2 min-h-32">
            {grouped[s].map((x) => (
              <button
                key={x.id}
                onClick={() => onOpen(x.id)}
                className="block w-full rounded-lg border border-border bg-card p-3 text-start transition-shadow hover:shadow-elevated"
              >
                <div className="text-sm font-medium leading-snug line-clamp-2">{x.title}</div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <PriorityBadge priority={x.priority} />
                  {x.assignee && (
                    <Avatar className="size-6">
                      {x.assignee.avatar_url && <AvatarImage src={x.assignee.avatar_url} />}
                      <AvatarFallback className="bg-primary-soft text-primary text-[10px]">
                        {initialsOf(displayName(x.assignee, lang))}
                      </AvatarFallback>
                    </Avatar>
                  )}
                </div>
                {x.due_date && (
                  <div className="mt-2 text-xs"><DueChip dateStr={x.due_date} /></div>
                )}
              </button>
            ))}
            {grouped[s].length === 0 && (
              <div className="px-2 py-6 text-center text-xs text-muted-foreground">{t("common.empty")}</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
