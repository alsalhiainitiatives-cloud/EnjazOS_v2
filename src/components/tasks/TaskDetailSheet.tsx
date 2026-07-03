import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Calendar, Trash2, Pencil, MessageSquare, Activity, User as UserIcon, Plus, Lock, HandHelping } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useI18n, formatDate, relativeTime, type DictKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { displayName, fetchTask, initialsOf } from "@/lib/tasks";
import { fetchContributions } from "@/lib/contributions";
import { StatusBadge, PriorityBadge } from "./TaskBadge";
import { TaskFormDialog } from "./TaskFormDialog";
import { ContributionDialog } from "./ContributionDialog";
import { EvidenceGallery } from "./EvidenceGallery";
import { CollaboratorsManager } from "./CollaboratorsManager";
import { ApprovalPanel } from "./ApprovalPanel";
import { RightsAlert } from "./RightsAlert";
import { SubtasksSection } from "./SubtasksSection";
import { TaskChecklist } from "./TaskChecklist";
import { ClaimContributionDialog } from "./ClaimContributionDialog";

interface Props { taskId: string | null; onClose: () => void; }

export function TaskDetailSheet({ taskId, onClose }: Props) {
  const { t, lang, dir } = useI18n();
  const { user, isAdmin } = useAuth();
  const qc = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [contribOpen, setContribOpen] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [commentBody, setCommentBody] = useState("");

  const { data: task, isLoading } = useQuery({
    queryKey: ["task", taskId],
    queryFn: () => fetchTask(taskId!),
    enabled: !!taskId,
  });

  const { data: comments } = useQuery({
    queryKey: ["task-comments", taskId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("task_comments")
        .select("*, author:profiles!task_comments_author_id_fkey(id, full_name_ar, full_name_en, avatar_url)")
        .eq("task_id", taskId!)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!taskId,
  });

  const { data: activity } = useQuery({
    queryKey: ["task-activity", taskId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("task_activity")
        .select("*, actor:profiles!task_activity_actor_id_fkey(id, full_name_ar, full_name_en)")
        .eq("task_id", taskId!)
        .order("created_at", { ascending: false })
        .limit(60);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!taskId,
  });

  const { data: contributions } = useQuery({
    queryKey: ["task-contributions", taskId],
    queryFn: () => fetchContributions(taskId!),
    enabled: !!taskId,
  });

  const addComment = useMutation({
    mutationFn: async () => {
      if (!user || !taskId) throw new Error("");
      const { error } = await supabase.from("task_comments").insert({
        task_id: taskId,
        author_id: user.id,
        body: commentBody.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setCommentBody("");
      qc.invalidateQueries({ queryKey: ["task-comments", taskId] });
      qc.invalidateQueries({ queryKey: ["task-activity", taskId] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const remove = useMutation({
    mutationFn: async () => {
      if (!taskId) return;
      const { error } = await supabase.from("tasks").delete().eq("id", taskId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("tasks.deleted"));
      qc.invalidateQueries({ queryKey: ["tasks"] });
      onClose();
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const canEdit = !!task && !!user && !task.locked_at && (task.assignee_id === user.id || task.created_by === user.id || isAdmin);
  const canDelete = !!task && !!user && (task.created_by === user.id || isAdmin);
  const canInviteCollab = !!task && !!user && (task.assignee_id === user.id || task.created_by === user.id || isAdmin);

  // Hidden contributors = anyone with contributions but NOT the assignee
  const hiddenCount = (contributions ?? []).filter(
    (c) => task && c.contributor_id !== task.assignee_id,
  ).reduce((set, c) => set.add(c.contributor_id), new Set<string>()).size;

  return (
    <>
      <Sheet open={!!taskId} onOpenChange={(o) => !o && onClose()}>
        <SheetContent side={dir === "rtl" ? "left" : "right"} className="w-full sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{t("tasks.details")}</SheetTitle>
            <SheetDescription className="sr-only">{t("tasks.details")}</SheetDescription>
          </SheetHeader>

          {isLoading || !task ? (
            <div className="py-10 text-center text-sm text-muted-foreground">{t("common.loading")}</div>
          ) : (
            <div className="mt-4 space-y-5 px-1">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-xl font-semibold leading-tight flex items-center gap-2">
                    {task.locked_at && <Lock className="size-4 text-success" />}
                    {task.title}
                  </h2>
                  <div className="flex shrink-0 gap-1">
                    {canEdit && (
                      <Button variant="ghost" size="icon" onClick={() => setEditOpen(true)} aria-label="Edit">
                        <Pencil className="size-4" />
                      </Button>
                    )}
                    {canDelete && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label="Delete"><Trash2 className="size-4 text-destructive" /></Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>{t("tasks.confirm_delete")}</AlertDialogTitle>
                            <AlertDialogDescription>{task.title}</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
                            <AlertDialogAction onClick={() => remove.mutate()}>{t("common.delete")}</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status={task.status} />
                  <PriorityBadge priority={task.priority} />
                </div>
              </div>

              {hiddenCount > 0 && !task.locked_at && <RightsAlert count={hiddenCount} />}

              <Tabs defaultValue="details">
                <TabsList className="w-full grid grid-cols-4">
                  <TabsTrigger value="details">{t("tabs.details")}</TabsTrigger>
                  <TabsTrigger value="contributions">
                    {t("tabs.contributions")}
                    {(contributions?.length ?? 0) > 0 && (
                      <span className="ms-1 text-xs text-muted-foreground">({contributions!.length})</span>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="evidence">{t("tabs.evidence")}</TabsTrigger>
                  <TabsTrigger value="approval">{t("tabs.approval")}</TabsTrigger>
                </TabsList>

                {/* DETAILS */}
                <TabsContent value="details" className="space-y-5 pt-4">
                  {task.description && (
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">{task.description}</p>
                  )}

                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-border p-4 text-sm">
                    <Meta icon={<UserIcon className="size-4" />} label={t("tasks.field_assignee")}>
                      {task.assignee ? (
                        <div className="flex items-center gap-2">
                          <Avatar className="size-6">
                            {task.assignee.avatar_url && <AvatarImage src={task.assignee.avatar_url} />}
                            <AvatarFallback className="bg-primary-soft text-primary text-[10px]">
                              {initialsOf(displayName(task.assignee, lang))}
                            </AvatarFallback>
                          </Avatar>
                          <span>{displayName(task.assignee, lang)}</span>
                        </div>
                      ) : <span className="text-muted-foreground">{t("common.unassigned")}</span>}
                    </Meta>
                    <Meta icon={<Calendar className="size-4" />} label={t("tasks.field_due")}>
                      {task.due_date ? formatDate(task.due_date, lang) : <span className="text-muted-foreground">{t("tasks.no_due")}</span>}
                    </Meta>
                    <Meta icon={<UserIcon className="size-4" />} label={t("tasks.created_by")}>
                      {displayName(task.creator, lang) || "—"}
                    </Meta>
                    <Meta icon={<Calendar className="size-4" />} label={t("tasks.created_at")}>
                      {formatDate(task.created_at, lang)}
                    </Meta>
                    {task.department && (
                      <Meta icon={<UserIcon className="size-4" />} label={t("tasks.field_department")}>
                        {lang === "ar" ? task.department.name_ar : task.department.name_en}
                      </Meta>
                    )}
                  </div>

                  <CollaboratorsManager taskId={task.id} canInvite={canInviteCollab && !task.locked_at} />

                  {user && task.created_by !== user.id && task.assignee_id !== user.id && !task.locked_at && (
                    <div className="rounded-lg border border-dashed border-primary/30 bg-primary-soft/40 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-sm">
                          <div className="font-medium">{t("claim.title")}</div>
                          <div className="text-xs text-muted-foreground">{t("claim.desc")}</div>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => setClaimOpen(true)}>
                          <HandHelping className="size-4" /> {t("claim.button")}
                        </Button>
                      </div>
                    </div>
                  )}

                  <TaskChecklist
                    taskId={task.id}
                    taskAssigneeId={task.assignee_id}
                    taskCreatedBy={task.created_by}
                    locked={!!task.locked_at}
                  />

                  <SubtasksSection
                    parentTaskId={task.id}
                    canManage={canEdit && !task.locked_at}
                  />

                  {/* Comments */}
                  <section>
                    <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                      <MessageSquare className="size-4" /> {t("tasks.comments")}
                      <span className="text-muted-foreground">({comments?.length ?? 0})</span>
                    </h3>
                    <div className="space-y-3">
                      {(comments ?? []).length === 0 && (
                        <p className="text-sm text-muted-foreground">{t("tasks.no_comments")}</p>
                      )}
                      {(comments ?? []).map((c: any) => (
                        <div key={c.id} className="flex gap-3 rounded-lg border border-border p-3">
                          <Avatar className="size-8 shrink-0">
                            {c.author?.avatar_url && <AvatarImage src={c.author.avatar_url} />}
                            <AvatarFallback className="bg-primary-soft text-primary text-xs">
                              {initialsOf(displayName(c.author, lang))}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-medium">{displayName(c.author, lang) || "—"}</span>
                              <span className="text-[11px] text-muted-foreground">{relativeTime(c.created_at, lang)}</span>
                            </div>
                            <p className="mt-1 whitespace-pre-wrap text-sm">{c.body}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 space-y-2">
                      <Textarea rows={2} placeholder={t("tasks.comment_placeholder")} value={commentBody} onChange={(e) => setCommentBody(e.target.value)} />
                      <div className="flex justify-end">
                        <Button size="sm" onClick={() => addComment.mutate()} disabled={!commentBody.trim() || addComment.isPending}>
                          {t("tasks.send_comment")}
                        </Button>
                      </div>
                    </div>
                  </section>

                  {/* Activity */}
                  <section>
                    <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                      <Activity className="size-4" /> {t("tasks.activity")}
                    </h3>
                    <ul className="space-y-2 text-sm">
                      {(activity ?? []).map((a: any) => (
                        <li key={a.id} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-muted-foreground hover:bg-muted/50">
                          <span>
                            <span className="font-medium text-foreground">{displayName(a.actor, lang) || "—"}</span>{" "}
                            {t(`activity.${a.kind}` as DictKey)}
                          </span>
                          <span className="text-[11px]">{relativeTime(a.created_at, lang)}</span>
                        </li>
                      ))}
                      {(activity ?? []).length === 0 && (
                        <li className="text-sm text-muted-foreground">{t("common.empty")}</li>
                      )}
                    </ul>
                  </section>
                </TabsContent>

                {/* CONTRIBUTIONS */}
                <TabsContent value="contributions" className="space-y-4 pt-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">{t("contrib.title")}</h3>
                    {!task.locked_at && (
                      <Button size="sm" onClick={() => setContribOpen(true)}>
                        <Plus className="size-4" /> {t("contrib.log_new")}
                      </Button>
                    )}
                  </div>

                  {(contributions ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground py-6 text-center">{t("contrib.empty")}</p>
                  ) : (
                    <ul className="space-y-3">
                      {contributions!.map((c) => (
                        <li key={c.id} className="rounded-lg border border-border p-3">
                          <div className="flex items-start gap-3">
                            <Avatar className="size-8 shrink-0">
                              {c.contributor?.avatar_url && <AvatarImage src={c.contributor.avatar_url} />}
                              <AvatarFallback className="bg-primary-soft text-primary text-xs">
                                {initialsOf(displayName(c.contributor, lang))}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-medium">{displayName(c.contributor, lang)}</span>
                                <span className="text-[11px] text-muted-foreground">{relativeTime(c.created_at, lang)}</span>
                              </div>
                              <p className="mt-1 whitespace-pre-wrap text-sm">{c.note}</p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                                <span>{t(`contrib.kind.${c.kind}` as DictKey)}</span>
                                {c.hours_spent != null && <span>{c.hours_spent} {t("contrib.hours_label")}</span>}
                                {c.evidence?.length ? <span>{c.evidence.length} × {t("tabs.evidence")}</span> : null}
                              </div>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>

                {/* EVIDENCE */}
                <TabsContent value="evidence" className="pt-4">
                  <EvidenceGallery contributions={contributions ?? []} />
                </TabsContent>

                {/* APPROVAL */}
                <TabsContent value="approval" className="pt-4">
                  <ApprovalPanel task={task} />
                </TabsContent>
              </Tabs>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <TaskFormDialog open={editOpen} onOpenChange={setEditOpen} task={task ?? null} />
      {task && <ContributionDialog open={contribOpen} onOpenChange={setContribOpen} taskId={task.id} />}
      {task && (
        <ClaimContributionDialog
          open={claimOpen}
          onOpenChange={setClaimOpen}
          taskId={task.id}
          taskTitle={task.title}
        />
      )}
    </>
  );
}

function Meta({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">{icon}{label}</div>
      <div className="text-sm">{children}</div>
    </div>
  );
}
