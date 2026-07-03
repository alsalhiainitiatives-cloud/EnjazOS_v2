import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge, PriorityBadge } from "@/components/tasks/TaskBadge";
import { useI18n, formatDate } from "@/lib/i18n";
import type { EmployeeDTO } from "@/lib/dashboard.functions";

function List({ tasks }: { tasks: EmployeeDTO["timeline"]["past"] }) {
  const { t, lang } = useI18n();
  if (tasks.length === 0) {
    return <div className="py-8 text-center text-sm text-muted-foreground">{t("common.empty")}</div>;
  }
  return (
    <ul className="divide-y divide-border">
      {tasks.map((tk) => (
        <li key={tk.id} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{tk.title}</div>
            {tk.due_date && (
              <div className="text-xs text-muted-foreground">{formatDate(tk.due_date, lang)}</div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <PriorityBadge priority={tk.priority as any} />
            <StatusBadge status={tk.status as any} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function TaskTimeline({ timeline }: { timeline: EmployeeDTO["timeline"] }) {
  const { t } = useI18n();
  return (
    <Tabs defaultValue="current">
      <TabsList>
        <TabsTrigger value="past">{t("dash.tl.past")} ({timeline.past.length})</TabsTrigger>
        <TabsTrigger value="current">{t("dash.tl.current")} ({timeline.current.length})</TabsTrigger>
        <TabsTrigger value="future">{t("dash.tl.future")} ({timeline.future.length})</TabsTrigger>
      </TabsList>
      <TabsContent value="past" className="mt-3"><List tasks={timeline.past} /></TabsContent>
      <TabsContent value="current" className="mt-3"><List tasks={timeline.current} /></TabsContent>
      <TabsContent value="future" className="mt-3"><List tasks={timeline.future} /></TabsContent>
    </Tabs>
  );
}