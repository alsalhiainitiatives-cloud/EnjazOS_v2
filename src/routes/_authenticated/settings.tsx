import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, KeyRound, Loader2, Save, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { initialsOf } from "@/lib/tasks";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "الإعدادات — إنجاز" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { lang } = useI18n();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">
          {lang === "ar" ? "الإعدادات" : "Settings"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {lang === "ar"
            ? "أدر معلومات حسابك وصورتك الشخصية وكلمة المرور."
            : "Manage your account details, profile picture and password."}
        </p>
      </header>

      <Tabs defaultValue="profile" className="space-y-4">
        <TabsList>
          <TabsTrigger value="profile" className="gap-2">
            <UserCog className="size-4" />
            {lang === "ar" ? "الملف الشخصي" : "Profile"}
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-2">
            <KeyRound className="size-4" />
            {lang === "ar" ? "الأمان" : "Security"}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="profile">
          <ProfileForm />
        </TabsContent>
        <TabsContent value="security">
          <PasswordForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ProfileForm() {
  const { lang } = useI18n();
  const { user, profile, refresh } = useAuth();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [jobAr, setJobAr] = useState("");
  const [jobEn, setJobEn] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setNameAr(profile.full_name_ar ?? "");
    setNameEn(profile.full_name_en ?? "");
    setJobAr(profile.job_title_ar ?? "");
    setJobEn(profile.job_title_en ?? "");
    setPhone((profile as any).phone ?? "");
    setAvatarUrl(profile.avatar_url ?? null);
  }, [profile]);

  const save = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name_ar: nameAr.trim() || null,
          full_name_en: nameEn.trim() || null,
          job_title_ar: jobAr.trim() || null,
          job_title_en: jobEn.trim() || null,
          phone: phone.trim() || null,
          avatar_url: avatarUrl,
        })
        .eq("id", user.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(lang === "ar" ? "تم حفظ الملف الشخصي." : "Profile saved.");
      await refresh();
      qc.invalidateQueries({ queryKey: ["notif-list"] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const onPickFile = () => fileRef.current?.click();

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f || !user) return;
    if (!f.type.startsWith("image/")) {
      toast.error(lang === "ar" ? "الملف يجب أن يكون صورة." : "File must be an image.");
      return;
    }
    if (f.size > 4 * 1024 * 1024) {
      toast.error(lang === "ar" ? "الحد الأقصى 4 ميجابايت." : "Max size is 4MB.");
      return;
    }
    setUploading(true);
    try {
      const ext = (f.name.split(".").pop() || "png").toLowerCase();
      const path = `${user.id}/avatar_${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("avatars")
        .upload(path, f, { upsert: true, contentType: f.type });
      if (upErr) throw upErr;
      const { data: signed, error: sErr } = await supabase.storage
        .from("avatars")
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      if (sErr) throw sErr;
      setAvatarUrl(signed.signedUrl);
      toast.success(lang === "ar" ? "تم تحميل الصورة — اضغط حفظ." : "Photo uploaded — click Save.");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const shownName = (lang === "ar" ? nameAr : nameEn) || user?.email || "";

  return (
    <div className="surface-card space-y-5 p-6">
      <div className="flex items-center gap-4">
        <Avatar className="size-20">
          {avatarUrl && <AvatarImage src={avatarUrl} />}
          <AvatarFallback className="bg-primary-soft text-primary text-lg">
            {initialsOf(shownName)}
          </AvatarFallback>
        </Avatar>
        <div className="space-y-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onFile}
          />
          <Button variant="outline" onClick={onPickFile} disabled={uploading}>
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
            {lang === "ar" ? "تحديث الصورة الشخصية" : "Update profile picture"}
          </Button>
          <p className="text-xs text-muted-foreground">
            {lang === "ar" ? "PNG أو JPG حتى 4 ميجابايت." : "PNG or JPG up to 4MB."}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>{lang === "ar" ? "الاسم بالعربية" : "Arabic name"}</Label>
          <Input value={nameAr} onChange={(e) => setNameAr(e.target.value)} maxLength={100} />
        </div>
        <div className="space-y-1.5">
          <Label>{lang === "ar" ? "الاسم بالإنجليزية" : "English name"}</Label>
          <Input value={nameEn} onChange={(e) => setNameEn(e.target.value)} maxLength={100} />
        </div>
        <div className="space-y-1.5">
          <Label>{lang === "ar" ? "المسمى الوظيفي (عربي)" : "Job title (Arabic)"}</Label>
          <Input value={jobAr} onChange={(e) => setJobAr(e.target.value)} maxLength={120} />
        </div>
        <div className="space-y-1.5">
          <Label>{lang === "ar" ? "المسمى الوظيفي (إنجليزي)" : "Job title (English)"}</Label>
          <Input value={jobEn} onChange={(e) => setJobEn(e.target.value)} maxLength={120} />
        </div>
        <div className="space-y-1.5">
          <Label>{lang === "ar" ? "رقم الجوال" : "Phone"}</Label>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
        </div>
        <div className="space-y-1.5">
          <Label>{lang === "ar" ? "البريد الإلكتروني" : "Email"}</Label>
          <Input value={user?.email ?? ""} disabled />
        </div>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {lang === "ar" ? "حفظ التغييرات" : "Save changes"}
        </Button>
      </div>
    </div>
  );
}

function PasswordForm() {
  const { lang } = useI18n();
  const { user } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  const change = useMutation({
    mutationFn: async () => {
      if (!user?.email) throw new Error("Not signed in");
      if (next.length < 8) {
        throw new Error(
          lang === "ar" ? "كلمة المرور يجب أن تكون 8 أحرف فأكثر." : "Password must be at least 8 characters.",
        );
      }
      if (next !== confirm) {
        throw new Error(
          lang === "ar" ? "كلمتا المرور غير متطابقتين." : "Passwords do not match.",
        );
      }
      // Re-verify current password before allowing change.
      const { error: signErr } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: current,
      });
      if (signErr) {
        throw new Error(
          lang === "ar" ? "كلمة المرور الحالية غير صحيحة." : "Current password is incorrect.",
        );
      }
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(lang === "ar" ? "تم تحديث كلمة المرور." : "Password updated.");
      setCurrent(""); setNext(""); setConfirm("");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <div className="surface-card space-y-4 p-6">
      <div className="space-y-1.5">
        <Label>{lang === "ar" ? "كلمة المرور الحالية" : "Current password"}</Label>
        <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>{lang === "ar" ? "كلمة المرور الجديدة" : "New password"}</Label>
          <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        </div>
        <div className="space-y-1.5">
          <Label>{lang === "ar" ? "تأكيد كلمة المرور" : "Confirm password"}</Label>
          <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        {lang === "ar"
          ? "لأمانك، سيتم التحقق من كلمة مرورك الحالية قبل الحفظ."
          : "For your security, your current password is verified before saving."}
      </p>
      <div className="flex justify-end">
        <Button
          onClick={() => change.mutate()}
          disabled={change.isPending || !current || !next || !confirm}
        >
          {change.isPending ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
          {lang === "ar" ? "تحديث كلمة المرور" : "Update password"}
        </Button>
      </div>
    </div>
  );
}
