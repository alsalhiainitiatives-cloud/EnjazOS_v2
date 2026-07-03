import { type ReactNode, useState } from "react";
import { Link, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import {
  LayoutDashboard,
  CheckSquare,
  Users,
  BarChart3,
  Settings,
  Shield,
  LogOut,
  Menu,
  Search,
  Inbox as InboxIcon,
  Award,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useI18n, type DictKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Logo } from "@/components/Logo";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { NotificationsBell } from "@/components/NotificationsBell";
import { countPendingInvites } from "@/lib/contributions";
import { canAccessRoute } from "@/lib/permissions";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  labelKey: DictKey;
  icon: React.ComponentType<{ className?: string }>;
  showCount?: boolean;
}

const NAV: NavItem[] = [
  { to: "/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
  { to: "/tasks", labelKey: "nav.tasks", icon: CheckSquare },
  { to: "/inbox", labelKey: "nav.inbox", icon: InboxIcon, showCount: true },
  { to: "/contributions", labelKey: "nav.my_contributions", icon: Award },
  { to: "/team", labelKey: "nav.team", icon: Users },
  { to: "/reports", labelKey: "nav.reports", icon: BarChart3 },
  { to: "/admin", labelKey: "nav.admin", icon: Shield },
  { to: "/settings", labelKey: "nav.settings", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { t, lang, dir } = useI18n();
  const { profile, isAdmin, user, roles } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();

  const items = NAV.filter((n) => canAccessRoute(roles, n.to));

  const { data: pendingCount = 0 } = useQuery({
    queryKey: ["pending-invites-count", user?.id],
    queryFn: () => countPendingInvites(user!.id),
    enabled: !!user,
    refetchInterval: 60_000,
  });

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const displayName =
    (lang === "ar" ? profile?.full_name_ar : profile?.full_name_en) ??
    profile?.email ??
    user?.email ??
    "";
  const initials = (displayName || "U")
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const SideContent = (
    <div className="flex h-full flex-col">
      <div className="px-5 py-5 border-b border-sidebar-border">
        <Logo />
      </div>
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {items.map((item) => {
          const active =
            location.pathname === item.to ||
            (item.to !== "/dashboard" && location.pathname.startsWith(item.to));
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
              )}
            >
              <item.icon className="size-[18px] shrink-0" />
              <span>{t(item.labelKey)}</span>
              {item.showCount && pendingCount > 0 && (
                <span className="ms-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1.5 text-[11px] font-semibold text-[color:oklch(0.25_0.04_175)]">
                  {pendingCount}
                </span>
              )}
              {active && !item.showCount && (
                <span className="ms-auto h-1.5 w-1.5 rounded-full bg-gold" />
              )}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-sidebar-border p-3">
        <button
          onClick={handleSignOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
        >
          <LogOut className="size-[18px]" />
          {t("common.signout")}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background flex" dir={dir}>
      {/* Desktop sidebar */}
      <aside
        className="hidden lg:flex w-64 flex-col fixed inset-y-0 z-30"
        style={
          {
            backgroundColor: "var(--color-sidebar)",
            color: "var(--color-sidebar-foreground)",
            [dir === "rtl" ? "right" : "left"]: 0,
          } as React.CSSProperties
        }
      >
        {SideContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-foreground/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div
            className="absolute inset-y-0 w-72"
            style={
              {
                backgroundColor: "var(--color-sidebar)",
                color: "var(--color-sidebar-foreground)",
                [dir === "rtl" ? "right" : "left"]: 0,
              } as React.CSSProperties
            }
          >
            {SideContent}
          </div>
        </div>
      )}

      {/* Main column */}
      <div
        className="flex-1 flex flex-col min-w-0"
        style={{ [dir === "rtl" ? "marginRight" : "marginLeft"]: undefined } as React.CSSProperties}
      >
        <div className="lg:ps-64 flex-1 flex flex-col min-h-screen">
          {/* Top bar */}
          <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="size-5" />
              </Button>

              <div className="relative flex-1 max-w-md hidden md:block">
                <Search className="absolute top-1/2 -translate-y-1/2 size-4 text-muted-foreground start-3" />
                <Input
                  placeholder={t("common.search")}
                  className={cn("h-9 bg-muted/60 border-transparent ps-9")}
                />
              </div>

              <div className="flex-1 md:hidden" />

              <div className="ms-auto flex items-center gap-2">
                <LanguageSwitch />
                <NotificationsBell />
                <div className="flex items-center gap-3 ps-2 border-s border-border">
                  <Avatar className="size-9">
                    {profile?.avatar_url && (
                      <AvatarImage src={profile.avatar_url} alt={displayName} />
                    )}
                    <AvatarFallback className="bg-primary-soft text-primary text-xs font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="hidden sm:block leading-tight">
                    <div className="text-sm font-medium">{displayName}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {(lang === "ar" ? profile?.job_title_ar : profile?.job_title_en) ??
                        (isAdmin
                          ? lang === "ar"
                            ? "مدير"
                            : "Admin"
                          : lang === "ar"
                            ? "موظف"
                            : "Member")}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </header>

          {/* Page content */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
