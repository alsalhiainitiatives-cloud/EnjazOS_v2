import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { X, Plus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useI18n, type DictKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import {
  TASK_PRIORITIES,
  displayName,
  initialsOf,
} from "@/lib/tasks";

export interface TeamMemberLite {
  id: string;
  full_name_ar: string | null;
  full_name_en: string | null;
  avatar_url: string | null;
  email: string;
  department_id: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initialMembers: TeamMemberLite[];
  scopeDepartmentId: string | null;
  allMembers: TeamMemberLite[];
}

export function JointTaskDialog({
  open,
  onOpenChange,
  initialMembers,
  scopeDepartmentId,
  allMembers,
}: Props) {
  const { t, lang } = useI18n();
  const { user, profile } = useAuth();
  const qc = useQueryClient();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] =
    useState<(typeof TASK_PRIORITIES)[number]>("medium");
  const [dueDate, setDueDate] = useState<string>("");
  const [primaryOwnerId, setPrimaryOwnerId] = useState<string>("__me");
  const [members, setMembers] = useState<TeamMemberLite[]>([]);
  const [externalPicker, setExternalPicker] = useState<string>("__none");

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
    enabled: open,
  });

  const deptMap = useMemo(() => {
    const m = new Map<string, { name_ar: string; name_en: string }>();
    (departments ?? []).forEach((d) => m.set(d.id, d));
    return m;
  }, [departments]);

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDescription("");
    setPriority("medium");
    setDueDate("");
    setPrimaryOwnerId("__me");
    setMembers(initialMembers);
    setExternalPicker("__none");
  }, [open, initialMembers]);

  const memberIds = useMemo(() => new Set(members.map((m) => m.id)), [members]);

  const externalCandidates = useMemo(() => {
    return allMembers.filter(
      (m) =>
        !memberIds.has(m.id) &&
        m.id !== user?.id &&
        (scopeDepartmentId
          ? m.department_id !== scopeDepartmentId
          : true),
    );
  }, [allMembers, memberIds, user?.id, scopeDepartmentId]);

  const addExternal = (id: string) => {
    if (id === "__none") return;
    const p = allMembers.find((m) => m.id === id);
    if (!p) return;
    setMembers((cur) => (cur.some((c) => c.id === id) ? cur : [...cur, p]));
    setExternalPicker("__none");
  };

  const removeMember = (id: string) => {
    setMembers((cur) => cur.filter((m) => m.id !== id));
    if (primaryOwnerId === id) setPrimaryOwnerId("__me");
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      if (members.length === 0) throw new Error(t("joint.need_members"));

      const ownerId = primaryOwnerId === "__me" ? user.id : primaryOwnerId;
      const owner =
        primaryOwnerId === "__me"
          ? null
          : members.find((m) => m.id === primaryOwnerId);
      const departmentId =
        owner?.department_id ?? profile?.department_id ?? scopeDepartmentId ?? null;

      const { data: created, error } = await supabase
        .from("tasks")
        .insert({
          title: title.trim(),
          description: description.trim() || null,
          status: "draft",
          priority,
          assignee_id: ownerId,
          department_id: departmentId,
          due_date: dueDate ? new Date(dueDate).toISOString() : null,
          created_by: user.id,
        })
        .select("id")
        .single();
      if (error) throw error;

      const invitees = members.filter((m) => m.id !== ownerId);
      if (invitees.length > 0) {
        const rows = invitees.map((m) => ({
          task_id: created.id,
          user_id: m.id,
          invited_by: user.id,
          role: (
            scopeDepartmentId &&
            m.department_id !== scopeDepartmentId
              ? "helper"
              : "co_owner") as "helper" | "co_owner",
          message: dueDate
            ? `حتى ${new Date(dueDate).toLocaleDateString("ar-SA")}`
            : null,
        }));
        const { error: invErr } = await supabase
          .from("task_collaborators")
          .insert(rows);
        if (invErr) throw invErr;
      }
    },
    onSuccess: () => {
      toast.success(t("joint.created"));
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["team-workload"] });
      qc.invalidateQueries({ queryKey: ["pending-invites-count"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("joint.title")}</DialogTitle>
          <DialogDescription>{t("joint.desc")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-3">
            <div className="text-sm font-semibold text-foreground/80">
              {t("joint.section.core")}
            </div>
            <div className="space-y-1.5">
              <Label>
                {t("tasks.field_title")}{" "}
                <span className="text-destructive">*</span>
              </Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("tasks.placeholder.title")}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("tasks.field_description")}</Label>
              <Textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("tasks.placeholder.desc")}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("tasks.field_priority")}</Label>
                <Select
                  value={priority}
                  onValueChange={(v) => setPriority(v as typeof priority)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {t(`tasks.priority.${p}` as DictKey)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("tasks.field_due")}</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{t("joint.primary_owner")}</Label>
                <Select
                  value={primaryOwnerId}
                  onValueChange={setPrimaryOwnerId}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__me">
                      {displayName(profile, lang) || profile?.email || "—"}
                    </SelectItem>
                    {members.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {displayName(m, lang) || m.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-semibold text-foreground/80">
              {t("joint.section.members")}{" "}
              <span className="text-muted-foreground font-normal">
                ({members.length})
              </span>
            </div>
            <div className="rounded-lg border border-border divide-y divide-border">
              {members.length === 0 && (
                <div className="p-4 text-sm text-muted-foreground text-center">
                  {t("joint.need_members")}
                </div>
              )}
              {members.map((m) => {
                const isExternal =
                  scopeDepartmentId &&
                  m.department_id !== scopeDepartmentId;
                const name = displayName(m, lang) || m.email;
                const dept = m.department_id
                  ? deptMap.get(m.department_id)
                  : null;
                return (
                  <div
                    key={m.id}
                    className="flex items-center gap-3 p-3"
                  >
                    <Avatar className="size-9">
                      {m.avatar_url && (
                        <AvatarImage src={m.avatar_url} alt={name} />
                      )}
                      <AvatarFallback className="bg-primary-soft text-primary text-xs font-semibold">
                        {initialsOf(name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate">
                        {name}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {dept
                          ? lang === "ar"
                            ? dept.name_ar
                            : dept.name_en
                          : t("team.no_dept")}
                      </div>
                    </div>
                    {isExternal && (
                      <Badge variant="outline" className="text-[10px]">
                        {t("joint.role.helper")}
                      </Badge>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => removeMember(m.id)}
                      aria-label={t("joint.remove")}
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-semibold text-foreground/80">
              {t("joint.section.external")}
            </div>
            <Select value={externalPicker} onValueChange={addExternal}>
              <SelectTrigger>
                <SelectValue placeholder={t("joint.external_ph")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">{t("joint.external_ph")}</SelectItem>
                {externalCandidates.map((m) => {
                  const dept = m.department_id
                    ? deptMap.get(m.department_id)
                    : null;
                  const name = displayName(m, lang) || m.email;
                  return (
                    <SelectItem key={m.id} value={m.id}>
                      {name}
                      {dept
                        ? ` — ${lang === "ar" ? dept.name_ar : dept.name_en}`
                        : ""}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            onClick={() => save.mutate()}
            disabled={!title.trim() || members.length === 0 || save.isPending}
          >
            <Plus className="size-4 me-1" />
            {save.isPending ? t("joint.creating") : t("joint.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}