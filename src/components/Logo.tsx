import { useI18n } from "@/lib/i18n";

export function Logo({ compact = false }: { compact?: boolean }) {
  const { t, lang } = useI18n();
  return (
    <div className="flex items-center gap-3">
      <div
        className="relative flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-soft"
        aria-hidden
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 7l8 4 8-4" />
          <path d="M4 12l8 4 8-4" />
          <path d="M4 17l8 4 8-4" />
        </svg>
        <span className="absolute -bottom-1 -end-1 size-3 rounded-full bg-gold ring-2 ring-background" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-base font-bold tracking-tight">{t("app.name")}</div>
          <div className="text-[11px] text-muted-foreground">
            {lang === "ar" ? t("org.short") : t("app.tagline")}
          </div>
        </div>
      )}
    </div>
  );
}
