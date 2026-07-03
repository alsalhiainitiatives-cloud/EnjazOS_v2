import { Languages } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

export function LanguageSwitch({ variant = "ghost" }: { variant?: "ghost" | "outline" }) {
  const { lang, setLang } = useI18n();
  const next = lang === "ar" ? "en" : "ar";
  return (
    <Button
      variant={variant}
      size="sm"
      onClick={() => setLang(next)}
      className="gap-2"
      aria-label="Toggle language"
    >
      <Languages className="size-4" />
      <span className="font-medium">{lang === "ar" ? "EN" : "ع"}</span>
    </Button>
  );
}
