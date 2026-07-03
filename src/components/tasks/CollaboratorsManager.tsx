import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useI18n, type DictKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { displayName, initialsOf } from "@/lib/tasks";
import {
  fetchCollaborators,
  inviteCollaborator,
  respondCollaborator,
} from "@/lib/contributions";

interface Props { taskId: string; canInvite: boolean }

export function CollaboratorsManager({ taskId, canInvite }: Props) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [pickUser, setPickUser] = useState<string>("");
  const [role, setRole] = useState<"helper" | "co_owner">("helper");
  const [message, setMessage] = useState("");

  const { data: collabs } = useQuery({
    queryKey: ["task-collaborators", taskId],
    queryFn: () => fetchCollaborators(taskId),
    enabled: !!taskId,
  });

  const { data: people } = useQuery({
    queryKey: ["people-min"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name_ar, full_name_en, email, avatar_url")
        .eq("status", "active")
        .order("full_name_ar");
      if (error) throw error;
      return data ?? [];
    },
  });

  const invite = useMutation({
    mutationFn: async () => {
      if (!user || !pickUser) return;
      await inviteCollaborator({
        taskId,
        userId: pickUser,
        invitedBy: user.id,
        role,
        message,
      });
    },
    onSuccess: () => {
      toast.success(t("collab.invited"));
      qc.invalidateQueries({ queryKey: ["task-collaborators", taskId] });
      qc.invalidateQueries({ queryKey: ["pending-invites-count"] });
      setInviteOpen(false);
      setPickUser(""); setRole("helper"); setMessage("");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const respond = useMutation({
    mutationFn: async ({ id, accept }: { id: string; accept: boolean }) =>
      respondCollaborator(id, accept),
    onSuccess: () => {
      toast.success(t("collab.responded"));
      qc.invalidateQueries({ queryKey: ["task-collaborators", taskId] });
      qc.invalidateQueries({ queryKey: ["pending-invites-count"] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const existing = new Set((collabs ?? []).map((c) => c.user_id));
  const available = (people ?? []).filter((p) => p.id !== user?.id && !existing.has(p.id));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold">{t("collab.title")}</h4>
        {canInvite && (
          <Button size="sm" variant="outline" onClick={() => setInviteOpen(true)}>
            <UserPlus className="size-4" /> {t("collab.invite")}
          </Button>
        )}
      </div>

      {(collabs ?? []).length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("collab.empty")}</p>
      ) : (
        <ul className="space-y-2">
          {collabs!.map((c) => {
            const isMe = c.user_id === user?.id;
            return (
              <li key={c.id} className="flex items-center justify-between gap-3 rounded-lg border border-border p-2.5">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <Avatar className="size-7">
                    {c.user?.avatar_url && <AvatarImage src={c.user.avatar_url} />}
                    <AvatarFallback className="bg-primary-soft text-primary text-[10px]">
                      {initialsOf(displayName(c.user, lang))}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{displayName(c.user, lang)}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {t(`collab.role.${c.role}` as DictKey)} · {t(`collab.status.${c.status}` as DictKey)}
                    </div>
                    {c.status === "declined" && c.decline_reason && (
                      <div className="mt-1.5 rounded-md border border-destructive/20 bg-destructive/5 px-2 py-1.5 text-[11px]">
                        <span className="font-semibold text-destructive">{t("inbox.decline_reason")}: </span>
                        <span className="whitespace-pre-wrap">{c.decline_reason}</span>
                      </div>
                    )}
                  </div>
                </div>
                {isMe && c.status === "pending" && (
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="default" onClick={() => respond.mutate({ id: c.id, accept: true })}>
                      {t("collab.accept")}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => respond.mutate({ id: c.id, accept: false })}>
                      {t("collab.decline")}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("collab.invite")}</DialogTitle>
            <DialogDescription>{t("collab.invite_desc")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>{t("tasks.field_assignee")}</Label>
              <Select value={pickUser} onValueChange={setPickUser}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {available.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{displayName(p, lang) || p.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("collab.role.helper")} / {t("collab.role.co_owner")}</Label>
              <Select value={role} onValueChange={(v) => setRole(v as "helper" | "co_owner")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="helper">{t("collab.role.helper")}</SelectItem>
                  <SelectItem value="co_owner">{t("collab.role.co_owner")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("collab.message")}</Label>
              <Textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={() => invite.mutate()} disabled={!pickUser || invite.isPending}>
              {invite.isPending ? t("common.saving") : t("collab.invite")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
