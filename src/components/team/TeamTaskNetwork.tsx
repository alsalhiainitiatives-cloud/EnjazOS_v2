import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { GitBranch, Network, UserRoundCheck, UsersRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { displayName, initialsOf, type TaskStatus } from "@/lib/tasks";
import { useI18n, type DictKey } from "@/lib/i18n";

type Lang = "ar" | "en";

type TaskNetworkTask = {
  id: string;
  title: string;
  status: TaskStatus;
  progress: number | null;
  department_id: string | null;
  assignee_id: string | null;
  assignee: NetworkPerson | null;
};

type NetworkPerson = {
  id: string;
  full_name_ar: string | null;
  full_name_en: string | null;
  avatar_url: string | null;
  job_title_ar?: string | null;
  job_title_en?: string | null;
};

type CollaboratorLink = {
  task_id: string;
  user_id: string;
  role: string;
  status: string;
  contribution_pct: number | null;
  user: NetworkPerson | null;
};

type NetworkGroup = {
  task: TaskNetworkTask;
  participants: Array<{
    person: NetworkPerson;
    role: "owner" | "helper" | "co_owner";
    share: number | null;
    progress: number;
  }>;
};

export function TeamTaskNetwork({
  scopeDepartmentId,
  taskIds,
}: {
  scopeDepartmentId: string | null | undefined;
  taskIds?: string[] | null;
}) {
  const { t, lang } = useI18n();

  const { data = [], isLoading } = useQuery({
    queryKey: ["team-task-network", scopeDepartmentId, taskIds?.join(",") ?? "all"],
    enabled: scopeDepartmentId !== undefined,
    queryFn: async () => {
      let taskQuery = supabase
        .from("tasks")
        .select(
          "id,title,status,progress,department_id,assignee_id,assignee:profiles!tasks_assignee_id_fkey(id,full_name_ar,full_name_en,avatar_url,job_title_ar,job_title_en)",
        )
        .neq("status", "cancelled")
        .order("updated_at", { ascending: false })
        .limit(24);

      if (scopeDepartmentId) taskQuery = taskQuery.eq("department_id", scopeDepartmentId);
      if (taskIds && taskIds.length > 0) taskQuery = taskQuery.in("id", taskIds);

      const { data: tasks, error: taskError } = await taskQuery;
      if (taskError) throw taskError;

      const taskRows = (tasks ?? []) as unknown as TaskNetworkTask[];
      if (taskRows.length === 0) return [] as NetworkGroup[];


      const { data: collabs, error: collabError } = await supabase
        .from("task_collaborators")
        .select(
          "task_id,user_id,role,status,contribution_pct,user:profiles!task_collaborators_user_id_fkey(id,full_name_ar,full_name_en,avatar_url,job_title_ar,job_title_en)",
        )
        .in(
          "task_id",
          taskRows.map((task) => task.id),
        )
        .eq("status", "accepted");
      if (collabError) throw collabError;

      const byTask = new Map<string, CollaboratorLink[]>();
      for (const link of (collabs ?? []) as unknown as CollaboratorLink[]) {
        byTask.set(link.task_id, [...(byTask.get(link.task_id) ?? []), link]);
      }

      return taskRows
        .map((task) => {
          const people = new Map<string, NetworkGroup["participants"][number]>();
          if (task.assignee) {
            people.set(task.assignee.id, {
              person: task.assignee,
              role: "owner",
              share: null,
              progress: Number(task.progress ?? 0),
            });
          }
          for (const link of byTask.get(task.id) ?? []) {
            if (!link.user) continue;
            people.set(link.user.id, {
              person: link.user,
              role: link.role === "co_owner" ? "co_owner" : "helper",
              share: link.contribution_pct,
              progress: Number(link.contribution_pct ?? task.progress ?? 0),
            });
          }
          return { task, participants: Array.from(people.values()) };
        })
        .filter((group) => group.participants.length > 1)
        .slice(0, 6);
    },
  });

  if (isLoading) return null;

  if (data.length === 0) {
    return (
      <section className="rounded-xl border border-dashed border-border bg-card/50 p-10 text-center text-sm text-muted-foreground">
        <Network className="mx-auto mb-3 size-8 opacity-40" />
        {t("team.network.empty")}
      </section>
    );
  }


  return (
    <section className="rounded-xl border border-border bg-card shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Network className="size-5 text-primary" />
            {t("team.network.title")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{t("team.network.subtitle")}</p>
        </div>
        <Badge variant="secondary" className="gap-1.5">
          <GitBranch className="size-3.5" />
          {data.length}
        </Badge>
      </div>

      <div className="grid gap-4 p-4 xl:grid-cols-2">
        {data.map((group) => (
          <TaskRoom key={group.task.id} group={group} lang={lang} statusLabel={t(`tasks.status.${group.task.status}` as DictKey)} />
        ))}
      </div>
    </section>
  );
}

function TaskRoom({ group, lang, statusLabel }: { group: NetworkGroup; lang: Lang; statusLabel: string }) {
  const owner = group.participants.find((p) => p.role === "owner");
  const helpers = group.participants.filter((p) => p.role !== "owner");
  const progress = Math.max(0, Math.min(100, Number(group.task.progress ?? 0)));

  return (
    <article className="relative min-h-[250px] rounded-lg border border-border bg-background p-4">
      <div className="absolute inset-x-0 top-0 h-1 bg-muted">
        <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
      </div>

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{group.task.title}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{progress}%</span>
            <span>•</span>
            <span>{group.participants.length}</span>
          </div>
        </div>
        <Badge variant="outline" className="shrink-0 text-[10px]">
          {statusLabel}
        </Badge>
      </div>

      <div className="relative mx-auto mt-5 h-[170px] max-w-[430px]">
        <ConnectionLines count={helpers.length} />
        {owner && <PersonNode item={owner} lang={lang} variant="owner" className="start-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rtl:translate-x-1/2" />}
        {helpers.slice(0, 6).map((item, index) => (
          <PersonNode
            key={item.person.id}
            item={item}
            lang={lang}
            variant={item.role === "co_owner" ? "co_owner" : "helper"}
            className={nodePosition(index, helpers.length)}
          />
        ))}
      </div>
    </article>
  );
}

function ConnectionLines({ count }: { count: number }) {
  const lines = useMemo(() => {
    const total = Math.min(count, 6);
    return Array.from({ length: total }, (_, i) => i);
  }, [count]);
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 430 170" aria-hidden="true">
      {lines.map((line) => {
        const end = svgEnd(line);
        return (
          <path
            key={line}
            d={`M215 86 C ${end.cx1} ${end.cy1}, ${end.cx2} ${end.cy2}, ${end.x} ${end.y}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="5 7"
            className="text-border"
          />
        );
      })}
    </svg>
  );
}

function PersonNode({
  item,
  lang,
  variant,
  className,
}: {
  item: NetworkGroup["participants"][number];
  lang: Lang;
  variant: "owner" | "co_owner" | "helper";
  className: string;
}) {
  const name = displayName(item.person, lang) || "—";
  const title = lang === "ar" ? item.person.job_title_ar : item.person.job_title_en;
  const tone =
    variant === "owner"
      ? "border-gold bg-gold text-gold-foreground shadow-floating"
      : variant === "co_owner"
        ? "border-info bg-info text-info-foreground shadow-elevated"
        : "border-primary bg-primary text-primary-foreground shadow-elevated";

  return (
    <div className={`group absolute ${className}`}>
      <div className={`grid size-14 place-items-center rounded-full border-2 ${tone}`}>
        <Avatar className="size-11 border border-background/70">
          {item.person.avatar_url && <AvatarImage src={item.person.avatar_url} alt={name} />}
          <AvatarFallback className="bg-transparent text-xs font-bold text-inherit">
            {initialsOf(name)}
          </AvatarFallback>
        </Avatar>
      </div>
      <div className="pointer-events-none absolute bottom-full start-1/2 z-20 mb-2 w-56 -translate-x-1/2 rounded-lg border border-border bg-popover p-3 text-popover-foreground opacity-0 shadow-floating transition-opacity group-hover:opacity-100 rtl:translate-x-1/2">
        <div className="flex items-center gap-2">
          {variant === "owner" ? <UserRoundCheck className="size-4 text-gold" /> : <UsersRound className="size-4 text-primary" />}
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{name}</div>
            {title && <div className="truncate text-xs text-muted-foreground">{title}</div>}
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-md bg-muted px-2 py-1">
            <div className="text-muted-foreground">{lang === "ar" ? "الدور" : "Role"}</div>
            <div className="font-medium">{roleLabel(variant, lang)}</div>
          </div>
          <div className="rounded-md bg-muted px-2 py-1">
            <div className="text-muted-foreground">{lang === "ar" ? "الإنجاز" : "Progress"}</div>
            <div className="font-medium">{Math.round(item.progress)}%</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function roleLabel(role: "owner" | "co_owner" | "helper", lang: Lang) {
  if (role === "owner") return lang === "ar" ? "المسؤول" : "Owner";
  if (role === "co_owner") return lang === "ar" ? "شريك تنفيذ" : "Co-owner";
  return lang === "ar" ? "مساهم" : "Contributor";
}

function nodePosition(index: number, count: number) {
  const positions = [
    "start-[8%] top-[8%]",
    "end-[8%] top-[8%]",
    "start-[6%] bottom-[10%]",
    "end-[6%] bottom-[10%]",
    "start-[42%] top-0",
    "start-[42%] bottom-0",
  ];
  if (count === 1) return "start-[42%] top-0";
  return positions[index] ?? positions[index % positions.length];
}

function svgEnd(index: number) {
  const points = [
    { x: 58, y: 36, cx1: 160, cy1: 58, cx2: 116, cy2: 36 },
    { x: 372, y: 36, cx1: 270, cy1: 58, cx2: 314, cy2: 36 },
    { x: 52, y: 136, cx1: 160, cy1: 112, cx2: 116, cy2: 136 },
    { x: 378, y: 136, cx1: 270, cy1: 112, cx2: 314, cy2: 136 },
    { x: 215, y: 24, cx1: 215, cy1: 62, cx2: 215, cy2: 42 },
    { x: 215, y: 150, cx1: 215, cy1: 110, cx2: 215, cy2: 130 },
  ];
  return points[index] ?? points[index % points.length];
}