import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/forbidden")({
  component: ForbiddenPage,
});

function ForbiddenPage() {
  const { lang } = useI18n();
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center text-center">
      <div className="flex size-16 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <ShieldAlert className="size-8" />
      </div>
      <h1 className="mt-6 text-2xl font-bold">
        {lang === "ar" ? "غير مصرّح" : "Access denied"}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {lang === "ar"
          ? "ليست لديك الصلاحية اللازمة لفتح هذه الصفحة. تواصل مع مسؤول النظام لمنحك الدور المناسب."
          : "You don't have permission to open this page. Contact your administrator to request the appropriate role."}
      </p>
      <Button asChild className="mt-6">
        <Link to="/dashboard">{lang === "ar" ? "العودة للوحة التحكم" : "Back to dashboard"}</Link>
      </Button>
    </div>
  );
}
