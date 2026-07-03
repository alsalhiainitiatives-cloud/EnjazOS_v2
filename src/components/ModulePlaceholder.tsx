import { useI18n, type DictKey } from "@/lib/i18n";
import { Construction } from "lucide-react";

export function ModulePlaceholder({ titleKey, descKey }: { titleKey: DictKey; descKey?: DictKey }) {
  const { t, lang } = useI18n();
  return (
    <div className="mx-auto max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">{t(titleKey)}</h1>
        {descKey && <p className="mt-1.5 text-muted-foreground">{t(descKey)}</p>}
      </div>
      <div className="surface-card flex flex-col items-center justify-center px-8 py-24 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <Construction className="size-7" />
        </div>
        <h2 className="mt-5 text-xl font-semibold">
          {lang === "ar" ? "قيد التطوير" : "Under development"}
        </h2>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          {lang === "ar"
            ? "نعمل على بناء هذه الوحدة ضمن المرحلة القادمة من منصة إنجاز."
            : "This module is being built in the next phase of EnjazOS."}
        </p>
      </div>
    </div>
  );
}
