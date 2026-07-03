import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Paperclip, ShieldCheck, ShieldX, HandHelping, ExternalLink, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useI18n, relativeTime, formatDate } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { displayName, initialsOf } from "@/lib/tasks";
import { StatusBadge, PriorityBadge } from "@/components/tasks/TaskBadge";
import { supabase } from "@/integrations/supabase/client";
import { fetchClaimsToReview, decideClaim, signedEvidenceUrl } from "@/lib/claims";

const CLAIM_SELECT = `
  *,
  claimant:profiles!task_contribution_claims_claimant_id_fkey(id, full_name_ar, full_name_en, avatar_url, email),
  reviewer:profiles!task_contribution_claims_reviewer_id_fkey(id, full_name_ar, full_name_en),
  task:tasks!task_contribution_claims_task_id_fkey(id, title, status, priority)
`;

async function fetchClaimsHistory(userId: string) {
  // Claims the manager already decided (approved/rejected)
  const { data, error } = await supabase
    .from("task_contribution_claims")
    .select(CLAIM_SELECT)
    .in("status", ["approved", "rejected"])
    .eq("reviewer_id", userId)
    .order("reviewed_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return data ?? [];
}

export function ClaimReviewPanel() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"pending" | "history">("pending");

  const { data: pending, isLoading } = useQuery({
    queryKey: ["claims-to-review", user?.id],
    queryFn: () => fetchClaimsToReview(user!.id),
    enabled: !!user,
  });
  const { data: history } = useQuery({
    queryKey: ["claims-history", user?.id],
    queryFn: () => fetchClaimsHistory(user!.id),
    enabled: !!user,
  });

  const rows = (pending ?? []) as any[];
  const hist = (history ?? []) as any[];
  if (isLoading) return null;
  if (rows.length === 0 && hist.length === 0) return null;

  const historyLabel = lang === "ar" ? "سجل الإجراءات" : "Action Log";
  const pendingLabel = lang === "ar" ? "قيد المراجعة" : "Pending";
  const emptyPending = lang === "ar" ? "لا توجد طلبات جديدة." : "No new requests.";
  const emptyHistory = lang === "ar" ? "لم يتم اتخاذ قرارات بعد." : "No decisions yet.";

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <HandHelping className="size-5 text-primary" />
        {t("claim.review_title")}
      </h2>
      <Tabs value={tab} onValueChange={(v) => setTab(v as any)}>
        <TabsList>
          <TabsTrigger value="pending" className="gap-2">
            {pendingLabel}
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px] tabular-nums">{rows.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <History className="size-3.5" />
            {historyLabel}
            <Badge variant="secondary" className="h-5 px-1.5 text-[10px] tabular-nums">{hist.length}</Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-3">
          {rows.length === 0 ? (
            <div className="surface-card py-8 text-center text-sm text-muted-foreground">{emptyPending}</div>
          ) : (
            <ul className="space-y-3">
              {rows.map((c) => (
                <ClaimCard
                  key={c.id}
                  claim={c}
                  onDecide={(approve, note, approvedPct) =>
                    user &&
                    decideClaim({
                      id: c.id,
                      reviewerId: user.id,
                      approve,
                      approvedSharePct: approvedPct,
                      decisionNote: note,
                    })
                      .then(() => {
                        toast.success(t("collab.responded"));
                        qc.invalidateQueries({ queryKey: ["claims-to-review"] });
                        qc.invalidateQueries({ queryKey: ["claims-history"] });
                        qc.invalidateQueries({ queryKey: ["notif-list"] });
                      })
                      .catch((e) => toast.error((e as Error).message))
                  }
                />
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-3">
          {hist.length === 0 ? (
            <div className="surface-card py-8 text-center text-sm text-muted-foreground">{emptyHistory}</div>
          ) : (
            <ul className="space-y-2">
              {hist.map((c) => (
                <li key={c.id} className="surface-card p-3">
                  <div className="flex items-start gap-3">
                    <Avatar className="size-9 shrink-0">
                      {c.claimant?.avatar_url && <AvatarImage src={c.claimant.avatar_url} />}
                      <AvatarFallback className="bg-primary-soft text-primary text-xs">
                        {initialsOf(displayName(c.claimant, lang))}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">{displayName(c.claimant, lang)}</span>
                        <Badge
                          variant="outline"
                          className={
                            c.status === "approved"
                              ? "border-success/30 bg-success/10 text-success"
                              : "border-destructive/30 bg-destructive/10 text-destructive"
                          }
                        >
                          {c.status === "approved"
                            ? lang === "ar" ? "معتمد" : "Approved"
                            : lang === "ar" ? "مرفوض" : "Rejected"}
                        </Badge>
                        {c.approved_share_pct != null && (
                          <Badge variant="secondary">{c.approved_share_pct}%</Badge>
                        )}
                        <span className="text-[11px] text-muted-foreground">
                          {c.reviewed_at ? relativeTime(c.reviewed_at, lang) : ""}
                        </span>
                      </div>
                      <div className="mt-0.5 text-sm text-muted-foreground truncate">
                        {c.task?.title}
                      </div>
                      {c.decision_note && (
                        <p className="mt-1.5 rounded-md bg-muted/50 px-2.5 py-1.5 text-xs whitespace-pre-wrap">
                          <span className="font-semibold">
                            {lang === "ar" ? "ملاحظة: " : "Note: "}
                          </span>
                          {c.decision_note}
                        </p>
                      )}
                      {c.reviewed_at && (
                        <div className="mt-1 text-[10px] text-muted-foreground">
                          {formatDate(c.reviewed_at, lang)}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </section>
  );
}

function ClaimCard({ claim, onDecide }: { claim: any; onDecide: (approve: boolean, note?: string, pct?: number) => any }) {
  const { t, lang } = useI18n();
  const [note, setNote] = useState("");
  const [approvedPct, setApprovedPct] = useState<number>(Number(claim.proposed_share_pct) || 0);
  const [busy, setBusy] = useState(false);

  const openAttachment = async (path: string) => {
    const url = await signedEvidenceUrl(path);
    if (url) window.open(url, "_blank", "noopener");
  };

  const decide = async (approve: boolean) => {
    setBusy(true);
    try { await onDecide(approve, note.trim() || undefined, approve ? approvedPct : undefined); }
    finally { setBusy(false); }
  };

  return (
    <li className="surface-card p-4">
      <div className="flex items-start gap-3">
        <Avatar className="size-10 shrink-0">
          {claim.claimant?.avatar_url && <AvatarImage src={claim.claimant.avatar_url} />}
          <AvatarFallback className="bg-primary-soft text-primary">
            {initialsOf(displayName(claim.claimant, lang))}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted-foreground">
            {displayName(claim.claimant, lang)} · {relativeTime(claim.created_at, lang)}
          </div>
          <h3 className="mt-0.5 text-base font-semibold">{claim.task?.title}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {claim.task?.status && <StatusBadge status={claim.task.status} />}
            {claim.task?.priority && <PriorityBadge priority={claim.task.priority} />}
            <Badge variant="outline">{t("claim.pending_badge")}</Badge>
            <Badge variant="secondary">{claim.proposed_share_pct}%</Badge>
          </div>
          <p className="mt-2 rounded-md bg-muted/50 px-3 py-2 text-sm whitespace-pre-wrap">{claim.role_note}</p>

          {claim.attachment_urls?.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {claim.attachment_urls.map((p: string, i: number) => (
                <Button key={i} size="sm" variant="outline" className="h-7 gap-1.5 text-xs" onClick={() => openAttachment(p)}>
                  <Paperclip className="size-3.5" />
                  {p.split("/").pop()}
                  <ExternalLink className="size-3" />
                </Button>
              ))}
            </div>
          )}

          <div className="mt-4 space-y-3 rounded-md border border-border bg-background p-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">{t("claim.approved_share_pct")}</Label>
                <Input
                  type="number" min={1} max={100} step={1}
                  value={approvedPct}
                  onChange={(e) => setApprovedPct(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("claim.decision_note")}</Label>
                <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => decide(true)} disabled={busy || !approvedPct}>
                <ShieldCheck className="size-4" /> {t("claim.approve_confirm")}
              </Button>
              <Button size="sm" variant="outline" onClick={() => decide(false)} disabled={busy}>
                <ShieldX className="size-4" /> {t("claim.reject_confirm")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}
