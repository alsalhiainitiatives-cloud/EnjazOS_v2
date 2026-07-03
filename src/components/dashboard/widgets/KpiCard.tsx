import type { LucideIcon } from "lucide-react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "info" | "success" | "destructive" | "gold" | "primary";
const tones: Record<Tone, string> = {
  info: "bg-info/10 text-info",
  success: "bg-success/10 text-success",
  destructive: "bg-destructive/10 text-destructive",
  gold: "bg-gold/15 text-[color:oklch(0.52_0.10_80)]",
  primary: "bg-primary/10 text-primary",
};

export function KpiCard({
  label,
  value,
  icon: Icon,
  tone = "primary",
  suffix,
  delta,
  helper,
  className,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone?: Tone;
  suffix?: string;
  delta?: number;
  helper?: string;
  className?: string;
}) {
  return (
    <div className={cn("surface-card p-5 transition-shadow hover:shadow-elevated", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm text-muted-foreground">{label}</div>
          <div className="mt-2 flex items-baseline gap-2">
            <div className="text-3xl font-bold tabular-nums">
              {value}
              {suffix}
            </div>
            {typeof delta === "number" && (
              <span
                className={cn(
                  "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-medium",
                  delta >= 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
                )}
              >
                {delta >= 0 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />}
                {Math.abs(delta)}%
              </span>
            )}
          </div>
          {helper && <div className="mt-1 text-xs text-muted-foreground">{helper}</div>}
        </div>
        <div className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", tones[tone])}>
          <Icon className="size-5" />
        </div>
      </div>
    </div>
  );
}