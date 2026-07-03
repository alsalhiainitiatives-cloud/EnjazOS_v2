import { useI18n, type DictKey } from "@/lib/i18n";
import { statusTone, priorityTone, type TaskStatus, type TaskPriority } from "@/lib/tasks";
import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: TaskStatus }) {
  const { t } = useI18n();
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium",
      statusTone(status),
    )}>
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {t(`tasks.status.${status}` as DictKey)}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const { t } = useI18n();
  return (
    <span className={cn(
      "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
      priorityTone(priority),
    )}>
      {t(`tasks.priority.${priority}` as DictKey)}
    </span>
  );
}
