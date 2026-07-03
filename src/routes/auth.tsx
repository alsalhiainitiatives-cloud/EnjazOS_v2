import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
import { LanguageSwitch } from "@/components/LanguageSwitch";

const searchSchema = z.object({
  mode: z.enum(["signin", "signup"]).optional(),
  redirect: z.string().optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — إنجاز" },
      { name: "description", content: "تسجيل الدخول إلى منصة إنجاز" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { t, lang } = useI18n();
  const { mode: initialMode, redirect } = Route.useSearch();
  const [mode, setMode] = useState<"signin" | "signup">(initialMode ?? "signin");
  const { session, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && session) {
      navigate({ to: redirect ?? "/dashboard", replace: true });
    }
  }, [authLoading, session, navigate, redirect]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName, full_name_ar: fullName },
            emailRedirectTo: `${window.location.origin}/dashboard`,
          },
        });
        if (error) throw error;
        toast.success(t("auth.signup_success"));
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err: any) {
      const msg = err?.message ?? String(err);
      toast.error(lang === "ar" ? translateAuthError(msg) : msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setOauthLoading(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result?.error) throw result.error;
    } catch (err: any) {
      toast.error(err?.message ?? String(err));
      setOauthLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Brand panel */}
      <aside className="relative hidden lg:flex flex-col justify-between p-12 text-sidebar-foreground overflow-hidden"
        style={{ backgroundColor: "var(--color-sidebar)" }}>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(40rem 30rem at 80% 10%, oklch(0.72 0.10 80 / 0.20), transparent 60%), radial-gradient(40rem 30rem at 10% 90%, oklch(0.68 0.10 175 / 0.20), transparent 60%)",
          }}
        />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative space-y-6">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            {t("app.tagline")}
          </h2>
          <p className="text-base text-sidebar-foreground/80 max-w-md leading-relaxed">
            {t("landing.hero_subtitle")}
          </p>
          <div className="flex items-center gap-2 pt-4">
            <div className="h-px flex-1 bg-sidebar-border" />
            <span className="text-xs text-sidebar-foreground/60">{t("org.name")}</span>
            <div className="h-px flex-1 bg-sidebar-border" />
          </div>
        </div>
        <div className="relative text-xs text-sidebar-foreground/60">
          © {new Date().getFullYear()} {t("org.short")}
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-between mb-8 lg:hidden">
            <Logo />
            <LanguageSwitch />
          </div>
          <div className="hidden lg:flex justify-end mb-8">
            <LanguageSwitch />
          </div>

          <div className="space-y-2 mb-8 text-center">
            <h1 className="text-3xl font-bold tracking-tight">
              {mode === "signin" ? t("auth.welcome") : t("auth.create_account")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {mode === "signin" ? t("auth.signin_subtitle") : t("auth.signup_subtitle")}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full h-11 gap-3 font-medium"
            onClick={handleGoogle}
            disabled={oauthLoading || submitting}
          >
            {oauthLoading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <GoogleIcon className="size-5" />
            )}
            {t("auth.google")}
          </Button>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs uppercase text-muted-foreground">{t("auth.or")}</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="full_name">{t("auth.full_name")}</Label>
                <Input
                  id="full_name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="h-11"
                  autoComplete="name"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">{t("auth.email")}</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-11"
                autoComplete="email"
                dir="ltr"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">{t("auth.password")}</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="h-11"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                dir="ltr"
              />
            </div>

            <Button type="submit" size="lg" className="w-full h-11 mt-2 gap-2" disabled={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {submitting
                ? mode === "signin" ? t("auth.signing_in") : t("auth.creating")
                : mode === "signin" ? t("auth.signin") : t("auth.signup")}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signin" ? t("auth.no_account") : t("auth.have_account")}{" "}
            <button
              type="button"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              className="font-medium text-primary hover:underline"
            >
              {mode === "signin" ? t("auth.signup") : t("auth.signin")}
            </button>
          </p>

          <p className="mt-8 text-center text-xs text-muted-foreground">
            {"\n"}
          </p>
        </div>
      </main>
    </div>
  );
}

function translateAuthError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "بيانات الدخول غير صحيحة";
  if (m.includes("already registered") || m.includes("user already")) return "البريد الإلكتروني مسجّل مسبقاً";
  if (m.includes("email not confirmed")) return "يرجى تأكيد بريدك الإلكتروني أولاً";
  if (m.includes("password")) return "كلمة المرور غير صالحة (6 أحرف على الأقل)";
  if (m.includes("network")) return "تعذّر الاتصال بالخادم";
  return msg;
}

function GoogleIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" {...props}>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  );
}
