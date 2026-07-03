import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Inbox, Calendar, Building2, User as UserIcon, Hourglass, ChevronDown, MessageSquareWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useI18n, relativeTime, formatDate, type DictKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { displayName, initialsOf } from "@/lib/tasks";
import { fetchMyInvitesAll, respondCollaborator } from "@/lib/contributions";
import { StatusBadge, PriorityBadge } from "@/components/tasks/TaskBadge";
import { supabase } from "@/integrations/supabase/client";
import { ClaimReviewPanel } from "@/components/inbox/ClaimReviewPanel";
import { VerbalRequestsPanel } from "@/components/inbox/VerbalRequestsPanel";

export const Route = createFileRoute("/_authenticated/inbox")({
  head: () => ({ meta: [{ title: "صندوق الطلبات — إنجاز" }] }),
  component: InboxPage,
});

type FilterKey = "pending" | "accepted" | "declined" | "all";

function InboxPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [declineFor, setDeclineFor] = useState<{ id: string; title: string } | null>(null);
  const [declineReason, setDeclineReason] = useState("");
  const [filter, setFilter] = useState<FilterKey>("pending");

  const { data, isLoading, error } = useQuery({
    queryKey: ["my-invites-all", user?.id],
    queryFn: () => fetchMyInvitesAll(user!.id),
    enabled: !!user,
  });

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`inbox-collab-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "task_collaborators", filter: `user_id=eq.${user.id}` },
        () => {
          qc.invalidateQueries({ queryKey: ["my-invites-all", user.id] });
          qc.invalidateQueries({ queryKey: ["pending-invites-count"] });
        },
      )
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);

  const respond = useMutation({
    mutationFn: async ({ id, accept, reason }: { id: string; accept: boolean; reason?: string }) =>
      respondCollaborator(id, accept, reason),
    onSuccess: () => {
      toast.success(t("collab.responded"));
      qc.invalidateQueries({ queryKey: ["my-invites-all"] });
      qc.invalidateQueries({ queryKey: ["pending-invites-count"] });
      qc.invalidateQueries({ queryKey: ["notif-list"] });
      qc.invalidateQueries({ queryKey: ["tasks-scoped"] });
      setDeclineFor(null);
      setDeclineReason("");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const all = (data ?? []) as any[];
  const counts = useMemo(() => ({
    pending: all.filter((i) => i.status === "pending").length,
    accepted: all.filter((i) => i.status === "accepted").length,
    declined: all.filter((i) => i.status === "declined").length,
    all: all.length,
  }), [all]);

  const sorted = useMemo(() => {
    const rank = (s: string) => (s === "pending" ? 0 : s === "accepted" ? 1 : s === "declined" ? 2 : 3);
    return [...all].sort((a, b) => {
      const r = rank(a.status) - rank(b.status);
      if (r !== 0) return r;
      return new Date(b.invited_at).getTime() - new Date(a.invited_at).getTime();
    });
  }, [all]);

  const visible = filter === "all" ? sorted : sorted.filter((i) => i.status === filter);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">{t("inbox.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("inbox.subtitle")}</p>
      </header>

      {/* Verbal task activation queue (I'm the manager) */}
      <VerbalRequestsPanel />

      {/* Hidden-contribution claims awaiting my review */}
      <ClaimReviewPanel />

      <Tabs value={filter} onValueChange={(v) => setFilter(v as FilterKey)}>
        <TabsList className="w-full justify-start overflow-x-auto">
          {(["pending", "accepted", "declined", "all"] as FilterKey[]).map((k) => (
            <TabsTrigger key={k} value={k} className="gap-2">
              {t(`inbox.filter.${k}` as DictKey)}
              <Badge variant="secondary" className="h-5 px-1.5 text-[10px] tabular-nums">{counts[k]}</Badge>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="surface-card py-16 text-center text-sm text-muted-foreground">{t("common.loading")}</div>
      ) : error ? (
        <div className="surface-card py-12 text-center text-sm text-destructive">
          {(error as Error).message}
        </div>
      ) : visible.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center px-8 py-20 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <Inbox className="size-7" />
          </div>
          <p className="mt-5 text-sm text-muted-foreground">
            {all.length === 0 ? t("inbox.empty") : t("inbox.no_results")}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((inv: any) => (
            <li key={inv.id} className="surface-card p-4">
              <div className="flex items-start gap-3">
                <Avatar className="size-10 shrink-0">
                  {inv.inviter?.avatar_url && <AvatarImage src={inv.inviter.avatar_url} />}
                  <AvatarFallback className="bg-primary-soft text-primary">
                    {initialsOf(displayName(inv.inviter, lang))}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-muted-foreground">
                    {t("inbox.invited_by")} · {displayName(inv.inviter, lang)} · {relativeTime(inv.invited_at, lang)}
                  </div>
                  <h3 className="mt-0.5 text-base font-semibold">{inv.task?.title}</h3>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {inv.task?.status && <StatusBadge status={inv.task.status} />}
                    {inv.task?.priority && <PriorityBadge priority={inv.task.priority} />}
                    <span className="text-[11px] text-muted-foreground">{t(`collab.role.${inv.role}` as DictKey)}</span>
                    <Badge
                      variant="outline"
                      className={
                        inv.status === "accepted"
                          ? "border-success/30 bg-success/10 text-success"
                          : inv.status === "declined"
                          ? "border-destructive/30 bg-destructive/10 text-destructive"
                          : inv.status === "pending"
                          ? "border-info/30 bg-info/10 text-info"
                          : ""
                      }
                    >
                      {t(`collab.status.${inv.status}` as DictKey)}
                    </Badge>
                  </div>
                  {inv.message && (
                    <p className="mt-2 rounded-md bg-muted/60 px-3 py-2 text-sm whitespace-pre-wrap">{inv.message}</p>
                  )}

                  {inv.status === "declined" && inv.decline_reason && (
                    <div className="mt-2 rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm">
                      <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-destructive">
                        <MessageSquareWarning className="size-3.5" />
                        {t("inbox.decline_reason")}
                        {inv.responded_at && <span className="font-normal text-muted-foreground">· {relativeTime(inv.responded_at, lang)}</span>}
                      </div>
                      <p className="whitespace-pre-wrap">{inv.decline_reason}</p>
                    </div>
                  )}

                  <TaskDetailsBlock task={inv.task} role={inv.role} />

                  {inv.status === "pending" ? (
                    <div className="mt-4 flex gap-2">
                      <Button size="sm" onClick={() => respond.mutate({ id: inv.id, accept: true })} disabled={respond.isPending}>
                        {t("collab.accept")}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => { setDeclineFor({ id: inv.id, title: inv.task?.title ?? "" }); setDeclineReason(""); }}
                        disabled={respond.isPending}
                      >
                        {t("collab.decline")}
                      </Button>
                    </div>
                  ) : inv.responded_at ? (
                    <div className="mt-3 text-[11px] text-muted-foreground">
                      {t("inbox.responded_at")} · {relativeTime(inv.responded_at, lang)}
                    </div>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!declineFor} onOpenChange={(o) => !o && setDeclineFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("decline.title")}</DialogTitle>
            <DialogDescription>{t("decline.desc")}</DialogDescription>
          </DialogHeader>
          {declineFor && (
            <div className="rounded-md bg-muted/50 px-3 py-2 text-sm font-medium">{declineFor.title}</div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="reason">{t("decline.reason_label")}</Label>
            <Textarea
              id="reason"
              rows={4}
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder={t("decline.reason_placeholder")}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeclineFor(null)}>{t("common.cancel")}</Button>
            <Button
              variant="destructive"
              disabled={!declineReason.trim() || respond.isPending}
              onClick={() => declineFor && respond.mutate({ id: declineFor.id, accept: false, reason: declineReason })}
            >
              {t("decline.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TaskDetailsBlock({ task, role }: { task: any; role: string }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(true);
  if (!task) return null;

  const deptName = task.department ? (lang === "ar" ? task.department.name_ar : task.department.name_en) : null;
  const assigneeName = task.assignee ? displayName(task.assignee, lang) : null;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mt-3 rounded-lg border border-border bg-muted/20">
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-muted-foreground">
        <span>{t("inbox.full_details")}</span>
        <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 border-t border-border px-3 py-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("inbox.description")}</div>
          <p className="mt-1 whitespace-pre-wrap text-sm">
            {task.description?.trim() ? task.description : <span className="italic text-muted-foreground">{t("inbox.no_description")}</span>}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {deptName && (
            <DetailRow icon={<Building2 className="size-3.5" />} label={t("inbox.department")} value={deptName} />
          )}
          {assigneeName && (
            <DetailRow icon={<UserIcon className="size-3.5" />} label={t("inbox.assignee")} value={assigneeName} />
          )}
          {task.created_at && (
            <DetailRow icon={<Calendar className="size-3.5" />} label={t("inbox.start_date")} value={formatDate(task.created_at, lang)} />
          )}
          {task.due_date && (
            <DetailRow icon={<Calendar className="size-3.5" />} label={t("inbox.due_date")} value={formatDate(task.due_date, lang)} />
          )}
          {task.estimated_hours != null && (
            <DetailRow icon={<Hourglass className="size-3.5" />} label={t("inbox.estimated_hours")} value={`${task.estimated_hours}`} />
          )}
          <DetailRow icon={<UserIcon className="size-3.5" />} label={t("inbox.role_in_task")} value={t(`collab.role.${role}` as DictKey)} />
        </div>

        {typeof task.progress === "number" && (
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{t("inbox.progress")}</span>
              <span className="tabular-nums">{task.progress}%</span>
            </div>
            <Progress value={task.progress} className="h-1.5" />
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

function DetailRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <span className="mt-0.5 flex size-6 items-center justify-center rounded-md bg-background text-muted-foreground">{icon}</span>
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="truncate font-medium">{value}</div>
      </div>
    </div>
  );
}
