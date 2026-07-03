import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Building2, KeyRound, Mail, Pencil, Plus, RefreshCw, Shield, Trash2, UserPlus, Users } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth, type AppRole } from "@/lib/auth-context";
import { useI18n } from "@/lib/i18n";
import { adminCreateUser, adminListUsers, adminResendInvite, adminResetPassword, adminUpdateUser, type AdminUserRow } from "@/lib/admin.functions";
import { requireRoles } from "@/lib/route-guards";
import { ADMIN_PLUS } from "@/lib/permissions";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: requireRoles(ADMIN_PLUS),
  component: AdminPage,
});

const ROLES: AppRole[] = ["super_admin", "admin", "manager", "employee"];
const ADMIN_USERS_QUERY_KEY = ["admin-users"] as const;
const ADMIN_DEPT_COUNTS_QUERY_KEY = ["admin-dept-counts"] as const;

const ROLE_LABELS: Record<AppRole, { ar: string; en: string }> = {
  super_admin: { ar: "سوبر أدمن", en: "Super Admin" },
  admin: { ar: "مدير تنفيذي", en: "Executive" },
  manager: { ar: "مدير إدارة", en: "Manager" },
  employee: { ar: "موظف", en: "Employee" },
};

const ROLE_VARIANT: Record<AppRole, "default" | "secondary" | "outline"> = {
  super_admin: "default",
  admin: "default",
  manager: "secondary",
  employee: "outline",
};

function AdminPage() {
  const { lang } = useI18n();
  const { hasRole } = useAuth();
  const isSuper = hasRole("super_admin");

  useAdminDirectoryRealtime();

  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">
          {lang === "ar" ? "لوحة الإدارة" : "Administration"}
        </h1>
        <p className="mt-1.5 text-muted-foreground">
          {lang === "ar"
            ? "إدارة الهيكلة التنظيمية، الإدارات، المستخدمين والصلاحيات."
            : "Manage org structure, departments, users and permissions."}
        </p>
      </div>

      <Tabs defaultValue="departments" className="w-full">
        <TabsList>
          <TabsTrigger value="departments">
            <Building2 className="size-4 me-2" />
            {lang === "ar" ? "الإدارات" : "Departments"}
          </TabsTrigger>
          <TabsTrigger value="users">
            <Users className="size-4 me-2" />
            {lang === "ar" ? "المستخدمون" : "Users"}
          </TabsTrigger>
          <TabsTrigger value="roles">
            <Shield className="size-4 me-2" />
            {lang === "ar" ? "الأدوار والصلاحيات" : "Roles & Permissions"}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="departments" className="mt-6">
          <DepartmentsTab />
        </TabsContent>
        <TabsContent value="users" className="mt-6">
          <UsersTab isSuper={isSuper} />
        </TabsContent>
        <TabsContent value="roles" className="mt-6">
          <RolesTab isSuper={isSuper} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function useAdminDirectoryRealtime() {
  const qc = useQueryClient();

  useEffect(() => {
    const refreshUsers = () => {
      qc.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEY, refetchType: "all" });
      qc.invalidateQueries({ queryKey: ADMIN_DEPT_COUNTS_QUERY_KEY, refetchType: "all" });
    };
    const refreshDepartments = () => {
      qc.invalidateQueries({ queryKey: ["admin-departments"], refetchType: "all" });
      qc.invalidateQueries({ queryKey: ADMIN_DEPT_COUNTS_QUERY_KEY, refetchType: "all" });
    };

    const channel = supabase
      .channel("admin-directory-live-refresh")
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, refreshUsers)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_roles" }, refreshUsers)
      .on("postgres_changes", { event: "*", schema: "public", table: "departments" }, refreshDepartments)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);
}

/* ============================ Departments ============================ */

type DeptRow = {
  id: string;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
};

type DeptForm = { name_ar: string; name_en: string; description_ar: string; description_en: string };

const emptyDeptForm: DeptForm = { name_ar: "", name_en: "", description_ar: "", description_en: "" };

function DepartmentsTab() {
  const { lang } = useI18n();
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DeptRow | null>(null);
  const [form, setForm] = useState<DeptForm>(emptyDeptForm);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyDeptForm);
    setDialogOpen(true);
  };
  const openEdit = (d: DeptRow) => {
    setEditing(d);
    setForm({
      name_ar: d.name_ar,
      name_en: d.name_en,
      description_ar: d.description_ar ?? "",
      description_en: d.description_en ?? "",
    });
    setDialogOpen(true);
  };

  const { data: depts = [], isLoading } = useQuery({
    queryKey: ["admin-departments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("departments")
        .select("id, name_ar, name_en, description_ar, description_en, created_at")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as (DeptRow & { created_at: string })[];
    },
  });

  const { data: counts = {} } = useQuery({
    queryKey: ["admin-dept-counts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("department_id");
      if (error) throw error;
      const map: Record<string, number> = {};
      for (const p of data) if (p.department_id) map[p.department_id] = (map[p.department_id] ?? 0) + 1;
      return map;
    },
  });

  const saveDept = useMutation({
    mutationFn: async () => {
      if (!form.name_ar.trim() || !form.name_en.trim()) {
        throw new Error(lang === "ar" ? "الاسم بالعربية والإنجليزية مطلوب" : "Arabic & English names required");
      }
      const payload = {
        name_ar: form.name_ar.trim(),
        name_en: form.name_en.trim(),
        description_ar: form.description_ar.trim() || null,
        description_en: form.description_en.trim() || null,
      };
      if (editing) {
        const { error } = await supabase.from("departments").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("departments").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editing ? (lang === "ar" ? "تم التحديث" : "Updated") : (lang === "ar" ? "تمت إضافة الإدارة" : "Department added"));
      qc.invalidateQueries({ queryKey: ["admin-departments"] });
      setForm(emptyDeptForm);
      setEditing(null);
      setDialogOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteDept = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("departments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(lang === "ar" ? "تم الحذف" : "Deleted");
      qc.invalidateQueries({ queryKey: ["admin-departments"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-lg">{lang === "ar" ? "الإدارات" : "Departments"}</CardTitle>
        <Button size="sm" onClick={openCreate}>
          <Plus className="size-4 me-1.5" />{lang === "ar" ? "إدارة جديدة" : "New department"}
        </Button>
        <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditing(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editing
                  ? (lang === "ar" ? "تعديل الإدارة" : "Edit department")
                  : (lang === "ar" ? "إضافة إدارة" : "Add department")}
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-2">
              <div className="grid gap-2">
                <Label>{lang === "ar" ? "الاسم (عربي)" : "Name (Arabic)"}</Label>
                <Input value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label>{lang === "ar" ? "الاسم (إنجليزي)" : "Name (English)"}</Label>
                <Input value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label>{lang === "ar" ? "الوصف (عربي)" : "Description (Arabic)"}</Label>
                <Textarea rows={2} value={form.description_ar} onChange={(e) => setForm({ ...form, description_ar: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label>{lang === "ar" ? "الوصف (إنجليزي)" : "Description (English)"}</Label>
                <Textarea rows={2} value={form.description_en} onChange={(e) => setForm({ ...form, description_en: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>{lang === "ar" ? "إلغاء" : "Cancel"}</Button>
              <Button onClick={() => saveDept.mutate()} disabled={saveDept.isPending}>
                {saveDept.isPending ? (lang === "ar" ? "جارٍ الحفظ..." : "Saving...") : (lang === "ar" ? "حفظ" : "Save")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground py-8 text-center">{lang === "ar" ? "جارٍ التحميل..." : "Loading..."}</p>
        ) : depts.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">{lang === "ar" ? "لا توجد إدارات بعد" : "No departments yet"}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{lang === "ar" ? "الإدارة" : "Department"}</TableHead>
                <TableHead>{lang === "ar" ? "الوصف" : "Description"}</TableHead>
                <TableHead className="text-center">{lang === "ar" ? "الموظفون" : "Members"}</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {depts.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">
                    <div>{lang === "ar" ? d.name_ar : d.name_en}</div>
                    <div className="text-xs text-muted-foreground">{lang === "ar" ? d.name_en : d.name_ar}</div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-md">
                    {(lang === "ar" ? d.description_ar : d.description_en) ?? "—"}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="secondary">{counts[d.id] ?? 0}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(d)} title={lang === "ar" ? "تعديل" : "Edit"}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          if (confirm(lang === "ar" ? "حذف هذه الإدارة؟" : "Delete this department?")) deleteDept.mutate(d.id);
                        }}
                        title={lang === "ar" ? "حذف" : "Delete"}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

/* ============================ Users ============================ */

type ProfileRow = Pick<AdminUserRow, "id" | "email" | "full_name_ar" | "full_name_en" | "job_title_ar" | "job_title_en" | "department_id" | "status" | "roles">;

function UsersTab({ isSuper }: { isSuper: boolean }) {
  const { lang } = useI18n();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const listUsersFn = useServerFn(adminListUsers);
  const createUserFn = useServerFn(adminCreateUser);
  const resendInviteFn = useServerFn(adminResendInvite);
  const updateUserFn = useServerFn(adminUpdateUser);
  const resetPasswordFn = useServerFn(adminResetPassword);

  const [editing, setEditing] = useState<ProfileRow | null>(null);
  const [editForm, setEditForm] = useState({
    full_name_ar: "",
    full_name_en: "",
    job_title_ar: "",
    job_title_en: "",
    department_id: "",
    status: "active" as "active" | "inactive" | "suspended",
    new_password: "",
  });

  const openEdit = (p: ProfileRow) => {
    setEditing(p);
    setEditForm({
      full_name_ar: p.full_name_ar ?? "",
      full_name_en: p.full_name_en ?? "",
      job_title_ar: p.job_title_ar ?? "",
      job_title_en: p.job_title_en ?? "",
      department_id: p.department_id ?? "",
      status: p.status,
      new_password: "",
    });
  };

  const refreshUsers = async () => {
    await qc.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEY, refetchType: "all" });
    await qc.refetchQueries({ queryKey: ADMIN_USERS_QUERY_KEY, type: "all" });
    await qc.invalidateQueries({ queryKey: ADMIN_DEPT_COUNTS_QUERY_KEY, refetchType: "all" });
  };

  const { data: profiles = [], isLoading, isFetching, isError, error } = useQuery({
    queryKey: ADMIN_USERS_QUERY_KEY,
    queryFn: async () => (await listUsersFn()).users as ProfileRow[],
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    enabled: !!user,
  });

  const { data: depts = [] } = useQuery({
    queryKey: ["admin-departments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("departments").select("id, name_ar, name_en").order("name_en");
      if (error) throw error;
      return data;
    },
  });

  const rolesByUser = profiles.reduce<Record<string, AppRole[]>>((acc, p) => {
    acc[p.id] = p.roles.map((role) => role.role);
    return acc;
  }, {});

  const deptName = (id: string | null) => {
    if (!id) return "—";
    const d = depts.find((x) => x.id === id);
    return d ? (lang === "ar" ? d.name_ar : d.name_en) : "—";
  };

  const [form, setForm] = useState({
    email: "",
    password: "",
    full_name_ar: "",
    full_name_en: "",
    job_title_ar: "",
    job_title_en: "",
    department_id: "",
    role: "employee" as AppRole,
  });

  const create = useMutation({
    mutationFn: async () => {
      const redirect = typeof window !== "undefined" ? `${window.location.origin}/auth` : undefined;
      return await createUserFn({
        data: {
          email: form.email.trim(),
          password: form.password || undefined,
          full_name_ar: form.full_name_ar || undefined,
          full_name_en: form.full_name_en || undefined,
          job_title_ar: form.job_title_ar || undefined,
          job_title_en: form.job_title_en || undefined,
          department_id: form.department_id || null,
          role: form.role,
          send_invite: !form.password,
          redirect_to: redirect,
        },
      });
    },
    onSuccess: async (res) => {
      toast.success(
        res?.invited
          ? lang === "ar" ? "تم إنشاء المستخدم وإرسال دعوة بالبريد" : "User created & invitation email sent"
          : lang === "ar" ? "تم إنشاء المستخدم" : "User created",
      );
      await refreshUsers();
      setForm({
        email: "", password: "", full_name_ar: "", full_name_en: "",
        job_title_ar: "", job_title_en: "", department_id: "", role: "employee",
      });
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resend = useMutation({
    mutationFn: async (email: string) => {
      const redirect = typeof window !== "undefined" ? `${window.location.origin}/auth` : undefined;
      await resendInviteFn({ data: { email, redirect_to: redirect } });
    },
    onSuccess: async () => {
      toast.success(lang === "ar" ? "تم إرسال الدعوة" : "Invitation sent");
      await refreshUsers();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateDept = useMutation({
    mutationFn: async ({ id, department_id }: { id: string; department_id: string | null }) => {
      await updateUserFn({ data: { id, department_id } });
    },
    onSuccess: () => {
      toast.success(lang === "ar" ? "تم التحديث" : "Updated");
      refreshUsers();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveEdit = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      await updateUserFn({
        data: {
          id: editing.id,
          full_name_ar: editForm.full_name_ar || null,
          full_name_en: editForm.full_name_en || null,
          job_title_ar: editForm.job_title_ar || null,
          job_title_en: editForm.job_title_en || null,
          department_id: editForm.department_id || null,
          status: editForm.status,
        },
      });
      if (editForm.new_password.trim()) {
        if (!isSuper) throw new Error(lang === "ar" ? "تغيير كلمة المرور للسوبر أدمن فقط" : "Password reset is super-admin only");
        await resetPasswordFn({ data: { id: editing.id, password: editForm.new_password.trim() } });
      }
    },
    onSuccess: async () => {
      toast.success(lang === "ar" ? "تم حفظ التعديلات" : "Changes saved");
      setEditing(null);
      await refreshUsers();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          {lang === "ar" ? "المستخدمون" : "Users"}
          {isFetching && !isLoading && <RefreshCw className="size-4 animate-spin text-muted-foreground" />}
        </CardTitle>
        {isSuper && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><UserPlus className="size-4 me-1.5" />{lang === "ar" ? "موظف جديد" : "New user"}</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{lang === "ar" ? "إضافة موظف جديد" : "Add new user"}</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-2 sm:grid-cols-2">
                <div className="grid gap-2 sm:col-span-2">
                  <Label>{lang === "ar" ? "البريد الإلكتروني" : "Email"}</Label>
                  <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div className="grid gap-2 sm:col-span-2">
                  <Label>
                    {lang === "ar" ? "كلمة المرور (اختياري)" : "Password (optional)"}
                  </Label>
                  <Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={lang === "ar" ? "اتركها فارغة لإرسال دعوة بالبريد" : "Leave empty to send email invitation"} />
                  <p className="text-xs text-muted-foreground">
                    {lang === "ar"
                      ? "إذا تُركت فارغة، سيتم إرسال رابط دعوة للمستخدم لتعيين كلمة المرور."
                      : "If left empty, an invitation email is sent so the user can set their password."}
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label>{lang === "ar" ? "الاسم (عربي)" : "Name (Arabic)"}</Label>
                  <Input value={form.full_name_ar} onChange={(e) => setForm({ ...form, full_name_ar: e.target.value })} />
                </div>
                <div className="grid gap-2">
                  <Label>{lang === "ar" ? "الاسم (إنجليزي)" : "Name (English)"}</Label>
                  <Input value={form.full_name_en} onChange={(e) => setForm({ ...form, full_name_en: e.target.value })} />
                </div>
                <div className="grid gap-2">
                  <Label>{lang === "ar" ? "المسمى الوظيفي (عربي)" : "Job title (Arabic)"}</Label>
                  <Input value={form.job_title_ar} onChange={(e) => setForm({ ...form, job_title_ar: e.target.value })} />
                </div>
                <div className="grid gap-2">
                  <Label>{lang === "ar" ? "المسمى الوظيفي (إنجليزي)" : "Job title (English)"}</Label>
                  <Input value={form.job_title_en} onChange={(e) => setForm({ ...form, job_title_en: e.target.value })} />
                </div>
                <div className="grid gap-2">
                  <Label>{lang === "ar" ? "الإدارة" : "Department"}</Label>
                  <Select value={form.department_id || "_none"} onValueChange={(v) => setForm({ ...form, department_id: v === "_none" ? "" : v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">{lang === "ar" ? "بدون" : "None"}</SelectItem>
                      {depts.map((d) => (
                        <SelectItem key={d.id} value={d.id}>{lang === "ar" ? d.name_ar : d.name_en}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>{lang === "ar" ? "الدور" : "Role"}</Label>
                  <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v as AppRole })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ROLES.map((r) => (
                        <SelectItem key={r} value={r}>{ROLE_LABELS[r][lang]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setOpen(false)}>{lang === "ar" ? "إلغاء" : "Cancel"}</Button>
                <Button onClick={() => create.mutate()} disabled={create.isPending}>
                  {create.isPending ? (lang === "ar" ? "جارٍ الإنشاء..." : "Creating...") : (lang === "ar" ? "إنشاء" : "Create")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground py-8 text-center">{lang === "ar" ? "جارٍ التحميل..." : "Loading..."}</p>
        ) : isError ? (
          <p className="text-sm text-destructive py-8 text-center">{error instanceof Error ? error.message : lang === "ar" ? "تعذر تحميل المستخدمين" : "Could not load users"}</p>
        ) : profiles.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center">{lang === "ar" ? "لا يوجد مستخدمون بعد" : "No users yet"}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{lang === "ar" ? "الاسم" : "Name"}</TableHead>
                <TableHead>{lang === "ar" ? "البريد" : "Email"}</TableHead>
                <TableHead>{lang === "ar" ? "الأدوار" : "Roles"}</TableHead>
                <TableHead>{lang === "ar" ? "الإدارة" : "Department"}</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {profiles.map((p) => {
                const userRoles = rolesByUser[p.id] ?? [];
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="font-medium">{(lang === "ar" ? p.full_name_ar : p.full_name_en) ?? p.email}</div>
                      <div className="text-xs text-muted-foreground">
                        {(lang === "ar" ? p.job_title_ar : p.job_title_en) ?? "—"}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{p.email}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {userRoles.length === 0 ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : userRoles.map((r) => (
                          <Badge key={r} variant={ROLE_VARIANT[r]}>{ROLE_LABELS[r][lang]}</Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Select
                        value={p.department_id ?? "_none"}
                        onValueChange={(v) => updateDept.mutate({ id: p.id, department_id: v === "_none" ? null : v })}
                      >
                        <SelectTrigger className="h-8 w-48"><SelectValue>{deptName(p.department_id)}</SelectValue></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="_none">{lang === "ar" ? "بدون" : "None"}</SelectItem>
                          {depts.map((d) => (
                            <SelectItem key={d.id} value={d.id}>{lang === "ar" ? d.name_ar : d.name_en}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title={lang === "ar" ? "تعديل" : "Edit"}
                          onClick={() => openEdit(p)}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        {isSuper && (
                          <Button
                            variant="ghost"
                            size="icon"
                            title={lang === "ar" ? "إعادة إرسال الدعوة" : "Resend invitation"}
                            onClick={() => resend.mutate(p.email)}
                            disabled={resend.isPending}
                          >
                            {resend.isPending ? <RefreshCw className="size-4 animate-spin" /> : <Mail className="size-4" />}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={!!editing} onOpenChange={(o) => { if (!o) setEditing(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {lang === "ar" ? "تعديل المستخدم" : "Edit user"} — {editing?.email}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>{lang === "ar" ? "الاسم (عربي)" : "Name (Arabic)"}</Label>
              <Input value={editForm.full_name_ar} onChange={(e) => setEditForm({ ...editForm, full_name_ar: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>{lang === "ar" ? "الاسم (إنجليزي)" : "Name (English)"}</Label>
              <Input value={editForm.full_name_en} onChange={(e) => setEditForm({ ...editForm, full_name_en: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>{lang === "ar" ? "المسمى الوظيفي (عربي)" : "Job title (Arabic)"}</Label>
              <Input value={editForm.job_title_ar} onChange={(e) => setEditForm({ ...editForm, job_title_ar: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>{lang === "ar" ? "المسمى الوظيفي (إنجليزي)" : "Job title (English)"}</Label>
              <Input value={editForm.job_title_en} onChange={(e) => setEditForm({ ...editForm, job_title_en: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>{lang === "ar" ? "الإدارة" : "Department"}</Label>
              <Select value={editForm.department_id || "_none"} onValueChange={(v) => setEditForm({ ...editForm, department_id: v === "_none" ? "" : v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">{lang === "ar" ? "بدون" : "None"}</SelectItem>
                  {depts.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{lang === "ar" ? d.name_ar : d.name_en}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>{lang === "ar" ? "الحالة" : "Status"}</Label>
              <Select value={editForm.status} onValueChange={(v) => setEditForm({ ...editForm, status: v as typeof editForm.status })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{lang === "ar" ? "نشط" : "Active"}</SelectItem>
                  <SelectItem value="inactive">{lang === "ar" ? "غير نشط" : "Inactive"}</SelectItem>
                  <SelectItem value="suspended">{lang === "ar" ? "موقوف" : "Suspended"}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {isSuper && (
              <div className="grid gap-2 sm:col-span-2">
                <Label className="flex items-center gap-1.5">
                  <KeyRound className="size-3.5" />
                  {lang === "ar" ? "كلمة مرور جديدة (اختياري)" : "New password (optional)"}
                </Label>
                <Input
                  type="text"
                  value={editForm.new_password}
                  onChange={(e) => setEditForm({ ...editForm, new_password: e.target.value })}
                  placeholder={lang === "ar" ? "8 أحرف على الأقل" : "At least 8 characters"}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>{lang === "ar" ? "إلغاء" : "Cancel"}</Button>
            <Button onClick={() => saveEdit.mutate()} disabled={saveEdit.isPending}>
              {saveEdit.isPending ? (lang === "ar" ? "جارٍ الحفظ..." : "Saving...") : (lang === "ar" ? "حفظ" : "Save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/* ============================ Roles ============================ */

function RolesTab({ isSuper }: { isSuper: boolean }) {
  const { lang } = useI18n();
  const qc = useQueryClient();
  const { user } = useAuth();
  const listUsersFn = useServerFn(adminListUsers);

  const { data: profiles = [] } = useQuery({
    queryKey: ADMIN_USERS_QUERY_KEY,
    queryFn: async () => (await listUsersFn()).users as ProfileRow[],
    staleTime: 0,
    refetchOnMount: "always",
    enabled: !!user,
  });

  const rolesByUser = profiles.reduce<Record<string, { id: string; role: AppRole }[]>>((acc, p) => {
    acc[p.id] = p.roles;
    return acc;
  }, {});

  const grant = useMutation({
    mutationFn: async ({ user_id, role }: { user_id: string; role: AppRole }) => {
      const existing = rolesByUser[user_id]?.find((x) => x.role === role);
      if (existing) throw new Error(lang === "ar" ? "الدور موجود بالفعل" : "Role already assigned");
      const { error } = await supabase.from("user_roles").insert({ user_id, role, granted_by: user?.id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(lang === "ar" ? "تم منح الدور" : "Role granted");
      qc.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEY, refetchType: "all" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const revoke = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("user_roles").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(lang === "ar" ? "تم إلغاء الدور" : "Role revoked");
      qc.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEY, refetchType: "all" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!isSuper) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          {lang === "ar"
            ? "إدارة الأدوار متاحة لصلاحية السوبر أدمن فقط."
            : "Role management is restricted to super admins."}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{lang === "ar" ? "الأدوار والصلاحيات" : "Roles & Permissions"}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {lang === "ar"
            ? "كل مستخدم يمكنه حمل أكثر من دور. الأذونات تُحسب على أعلى دور."
            : "Each user may hold multiple roles. Permissions resolve to the highest role."}
        </p>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{lang === "ar" ? "المستخدم" : "User"}</TableHead>
              <TableHead>{lang === "ar" ? "الأدوار الحالية" : "Current roles"}</TableHead>
              <TableHead className="w-56">{lang === "ar" ? "منح دور" : "Grant role"}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles.map((p) => {
              const userRoles = rolesByUser[p.id] ?? [];
              return (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="font-medium">{(lang === "ar" ? p.full_name_ar : p.full_name_en) ?? p.email}</div>
                    <div className="text-xs text-muted-foreground">{p.email}</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {userRoles.length === 0 ? (
                        <span className="text-xs text-muted-foreground">—</span>
                      ) : userRoles.map((r) => (
                        <Badge key={r.id} variant={ROLE_VARIANT[r.role]} className="gap-1.5">
                          {ROLE_LABELS[r.role][lang]}
                          <button
                            onClick={() => {
                              if (confirm(lang === "ar" ? "إلغاء هذا الدور؟" : "Revoke this role?")) revoke.mutate(r.id);
                            }}
                            className="hover:text-destructive"
                            aria-label="revoke"
                          >
                            ×
                          </button>
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Select
                      value=""
                      onValueChange={(v) => grant.mutate({ user_id: p.id, role: v as AppRole })}
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder={lang === "ar" ? "اختر دوراً..." : "Pick a role..."} />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.filter((r) => !userRoles.some((x) => x.role === r)).map((r) => (
                          <SelectItem key={r} value={r}>{ROLE_LABELS[r][lang]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
