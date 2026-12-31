import { useQueryClient } from "@tanstack/react-query";
import {
  AudioLines,
  BarChart3,
  Gauge,
  LogOut,
  Mic,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";

import {
  preloadLimitsPage,
  preloadStatsPage,
  preloadUsersPage,
  preloadVoicesPage,
} from "@/app/preload";
import { Brand } from "@/components/brand";
import { Button, buttonVariants } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { logout } from "@/features/auth/api";
import { UsageMeter } from "@/features/usage/UsageBadge";
import { useMe } from "@/features/usage/api";
import { clearStoredAudio } from "@/lib/audioStorage";
import { cn } from "@/lib/cn";
import { strings } from "@/lib/strings";

function SidebarLink({
  to,
  icon: Icon,
  label,
  end,
  onNavigate,
  onPreload,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  end?: boolean;
  onNavigate?: () => void;
  onPreload?: () => void;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      onMouseEnter={onPreload}
      onFocus={onPreload}
      onTouchStart={onPreload}
      className={({ isActive }) =>
        cn(
          buttonVariants({
            variant: isActive ? "secondary" : "ghost",
            size: "default",
          }),
          "w-full justify-start gap-2.5 px-3 font-medium",
          isActive ? "text-foreground" : "text-muted-foreground",
        )
      }
    >
      <Icon className="h-4 w-4" />
      {label}
    </NavLink>
  );
}

export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const [loggingOut, setLoggingOut] = useState(false);

  const initial = me?.email?.slice(0, 1).toUpperCase() ?? "?";
  const isAdmin = me?.role === "admin";

  // Sahifa chunk'larini bo'sh vaqtda oldindan yuklaymiz.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void preloadVoicesPage();
      if (isAdmin) {
        void preloadUsersPage();
        void preloadStatsPage();
        void preloadLimitsPage();
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [isAdmin]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      clearStoredAudio();
      queryClient.clear();
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="flex h-full flex-col px-4 py-5">
      <Brand className="px-2" />

      <nav className="mt-7 flex flex-1 flex-col gap-6">
        <div className="space-y-1">
          <SidebarLink
            to="/"
            end
            icon={AudioLines}
            label={strings.nav.tts}
            onNavigate={onNavigate}
          />
          <SidebarLink
            to="/voices"
            icon={Mic}
            label={strings.nav.voices}
            onNavigate={onNavigate}
            onPreload={() => void preloadVoicesPage()}
          />
        </div>

        {isAdmin ? (
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {strings.nav.admin}
            </p>
            <SidebarLink
              to="/admin/users"
              icon={Users}
              label={strings.nav.users}
              onNavigate={onNavigate}
              onPreload={() => void preloadUsersPage()}
            />
            <SidebarLink
              to="/admin/stats"
              icon={BarChart3}
              label={strings.nav.stats}
              onNavigate={onNavigate}
              onPreload={() => void preloadStatsPage()}
            />
            <SidebarLink
              to="/admin/limits"
              icon={Gauge}
              label={strings.nav.limits}
              onNavigate={onNavigate}
              onPreload={() => void preloadLimitsPage()}
            />
          </div>
        ) : null}
      </nav>

      <div className="mt-6 space-y-3 border-t border-border pt-4">
        <UsageMeter />

        <div className="flex items-center gap-3 px-1">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-background text-sm font-medium">
            {initial}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{me?.email}</p>
            <p className="text-xs text-muted-foreground">
              {isAdmin ? strings.admin.roleAdmin : strings.admin.roleUser}
            </p>
          </div>
        </div>

        <Button
          variant="ghost"
          className="w-full justify-start gap-2 px-3 font-normal text-muted-foreground"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          {loggingOut ? (
            <Spinner className="h-4 w-4" />
          ) : (
            <LogOut className="h-4 w-4" />
          )}
          {strings.nav.logout}
        </Button>
      </div>
    </div>
  );
}
