import ViewingAsBanner from "@/components/common/ViewingAsBanner";
import ErrorFallback from "@/components/custom/utils/ErrorFallback";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { useViewingAs } from "@/hooks/useViewingAs";
import { useLogout } from "@/hooks/auth/useLogin";
import { getInitials } from "@/utils/app.utils";
import { getMainNavigation, routes } from "@/utils/nav.constant";
import {
  BookOpenCheck,
  GraduationCap,
  LogOut,
  Menu,
  School,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Link, Outlet, useLocation } from "react-router-dom";
import RealtimeStatus from "@/realtime/RealtimeStatus";
import { useStudentRealtime } from "@/realtime/useStudentRealtime";

const navigationTones = {
  dashboard: "bg-[#efe2ec] text-[#6f345b]",
  profile: "bg-[#f1e4da] text-[#744530]",
  growth: "bg-emerald-100 text-emerald-800",
  spark: "bg-amber-100 text-amber-800",
  echo: "bg-fuchsia-100 text-fuchsia-800",
  walls: "bg-rose-100 text-rose-800",
  quizzes: "bg-orange-100 text-orange-800",
  resources: "bg-teal-100 text-teal-800",
  notifications: "bg-sky-100 text-sky-800",
  drop: "bg-violet-100 text-violet-800",
};

const navigationDescriptions = {
  dashboard: "Your day at a glance",
  profile: "View your complete school profile",
  growth: "See your progress",
  spark: "Respond to today’s prompt",
  echo: "Reflect and share",
  walls: "See your class and school",
  quizzes: "Complete assessments",
  resources: "View assigned activities",
  notifications: "Updates that need attention",
  drop: "Share a concern safely",
};

const groupFor = (routeKey) => {
  if (["dashboard", "profile"].includes(routeKey)) return "today";
  if (["growth", "spark", "quizzes", "resources"].includes(routeKey)) {
    return "learning";
  }
  return "community";
};

const groupLabels = {
  today: { title: "Today", icon: School },
  learning: { title: "Learn & respond", icon: BookOpenCheck },
  community: { title: "School community", icon: GraduationCap },
};

const isCurrentPath = (pathname, item) =>
  pathname === item.url || pathname.startsWith(`${item.url}/`);

export default function DashboardLayout() {
  const { context } = useSchoolContext();
  const { logoutStudent, isLogoutPending } = useLogout();
  const { isReadOnly } = useViewingAs();
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { school, user } = context;
  const realtimeStatus = useStudentRealtime({ enabled: !isReadOnly });
  const navigation = getMainNavigation(context);
  const current =
    navigation.find((item) => isCurrentPath(pathname, item)) ?? navigation[0];
  const groups = useMemo(
    () =>
      ["today", "learning", "community"]
        .map((id) => ({
          id,
          ...groupLabels[id],
          items: navigation.filter((item) => groupFor(item.routeKey) === id),
        }))
        .filter((group) => group.items.length),
    [navigation],
  );
  const mobilePrimary = ["dashboard", "spark", "resources", "echo"]
    .map((routeKey) => navigation.find((item) => item.routeKey === routeKey))
    .filter(Boolean)
    .slice(0, 4);
  const mobileMore = navigation.filter(
    (item) =>
      !mobilePrimary.some((primary) => primary.routeKey === item.routeKey),
  );
  const profileAvailable = navigation.some(
    (item) => item.routeKey === routes.PROFILE.routeKey,
  );
  const studentIdentity = (
    <>
      <Avatar className="size-10">
        <AvatarImage src={user.avatarUrl} alt={user.fullName || "Student"} />
        <AvatarFallback>
          {getInitials(user.fullName || "Student")}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-[#2f2638]">
          {user.fullName || "Student"}
        </p>
        <p className="truncate text-xs text-[#766d78]">
          {user.username || user.email}
        </p>
      </div>
    </>
  );

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const close = (event) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [mobileMenuOpen]);

  const navigationLink = (item, compact = false) => {
    const active = isCurrentPath(pathname, item);
    const Icon = item.icon;
    const activeTone =
      navigationTones[item.routeKey] || "bg-accent text-accent-foreground";
    return (
      <Link
        key={item.routeKey}
        to={item.url}
        aria-current={active ? "page" : undefined}
        className={`group flex items-center rounded-xl text-sm transition-all ${
          compact
            ? "min-w-[4.25rem] flex-col gap-1 px-2 py-2 text-[10px] font-semibold"
            : "gap-3 px-3 py-2.5 font-medium"
        } ${
          active
            ? `${activeTone} shadow-sm`
            : "text-[#635b68] hover:bg-[#f3ebe3] hover:text-[#2f2638]"
        }`}
      >
        <Icon className={compact ? "size-5" : "size-4"} aria-hidden="true" />
        <span className={compact ? "max-w-full truncate" : ""}>
          {item.title}
        </span>
      </Link>
    );
  };

  return (
    <div className="student-canvas min-h-screen">
      <a
        href="#student-main"
        className="sr-only z-50 rounded-lg bg-background px-3 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to main content
      </a>

      <aside className="student-sidebar fixed inset-y-0 left-0 hidden w-72 flex-col border-r p-4 md:flex">
        <div className="flex items-center gap-3 border-b border-[#e5d9ce] pb-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-[#e9c8c4] bg-[#fde9df] p-2">
            {school.logoUrl ? (
              <img
                src={school.logoUrl}
                alt={`${school.name} logo`}
                className="size-full object-contain"
              />
            ) : (
              <GraduationCap
                className="size-6 text-primary"
                aria-hidden="true"
              />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold text-[#2f2638]">
              {school.name}
            </p>
            <p className="text-xs text-[#766d78]">Student workspace</p>
          </div>
        </div>

        <nav
          aria-label="Student workspace"
          className="mt-4 space-y-5 overflow-y-auto"
        >
          {groups.map((group) => {
            const GroupIcon = group.icon;
            return (
              <section key={group.id}>
                <p className="mb-1.5 flex items-center gap-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  <GroupIcon className="size-3.5" aria-hidden="true" />
                  {group.title}
                </p>
                <div className="space-y-1">
                  {group.items.map((item) => navigationLink(item))}
                </div>
              </section>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-[#e5d9ce] pt-4">
          {profileAvailable ? (
            <Link
              to={routes.PROFILE.url}
              className="flex items-center gap-3 rounded-xl p-1 transition hover:bg-[#f3ebe3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Open my complete profile"
            >
              {studentIdentity}
            </Link>
          ) : (
            <div className="flex items-center gap-3 p-1">{studentIdentity}</div>
          )}
          {!isReadOnly ? (
            <Button
              type="button"
              variant="outline"
              className="mt-3 w-full"
              onClick={logoutStudent}
              disabled={isLogoutPending}
            >
              <LogOut aria-hidden="true" />
              {isLogoutPending ? "Signing out..." : "Log out"}
            </Button>
          ) : null}
        </div>
      </aside>

      <div className="min-w-0 max-w-full md:pl-72">
        <ViewingAsBanner />
        <header
          className={`student-topbar ${
            isReadOnly ? "relative" : "sticky top-0"
          } z-20 flex min-h-16 items-center justify-between gap-3 border-b border-[#dfd3c7] bg-[#fffaf4]/95 px-4 py-3 backdrop-blur`}
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#2f2638]">
              {current?.title || "Student workspace"}
            </p>
            <p className="truncate text-xs text-[#766d78]">
              {navigationDescriptions[current?.routeKey] || school.name}
            </p>
          </div>
          {!isReadOnly ? (
            <div className="flex items-center gap-2">
              <RealtimeStatus status={realtimeStatus} />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={logoutStudent}
                disabled={isLogoutPending}
                className="md:hidden"
                aria-label="Log out"
              >
                <LogOut aria-hidden="true" />
              </Button>
            </div>
          ) : null}
        </header>

        <main
          id="student-main"
          className="min-w-0 max-w-full overflow-x-clip p-2 pb-24 sm:p-4 sm:pb-24 md:pb-4"
        >
          <div className="mx-auto min-h-[calc(100vh-6rem)] min-w-0 max-w-7xl overflow-x-hidden">
            <ErrorBoundary FallbackComponent={ErrorFallback}>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
      </div>

      <nav
        aria-label="Primary student navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[#dfd3c7] bg-[#fffaf4]/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_30px_-24px_rgba(47,38,56,0.5)] backdrop-blur md:hidden"
      >
        {mobilePrimary.map((item) => navigationLink(item, true))}
        <button
          type="button"
          className={`flex min-w-[4.25rem] flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold ${
            mobileMore.some((item) => isCurrentPath(pathname, item))
              ? "bg-accent text-accent-foreground"
              : "text-[#635b68]"
          }`}
          aria-expanded={mobileMenuOpen}
          aria-controls="student-more-navigation"
          onClick={() => setMobileMenuOpen(true)}
        >
          <Menu className="size-5" aria-hidden="true" />
          More
        </button>
      </nav>

      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-40 flex items-end bg-slate-950/40 p-2 backdrop-blur-sm md:hidden"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <section
            id="student-more-navigation"
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-more-title"
            className="max-h-[82vh] w-full overflow-y-auto rounded-2xl border bg-background p-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="student-more-title"
                  className="font-serif text-2xl font-semibold"
                >
                  More from your school
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Open the tools available to your student account.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close navigation"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X aria-hidden="true" />
              </Button>
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {mobileMore.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.routeKey}
                    to={item.url}
                    className="flex items-start gap-3 rounded-xl border bg-card p-4 transition hover:border-primary/30 hover:bg-accent/50"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold">
                        {item.title}
                      </span>
                      <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                        {navigationDescriptions[item.routeKey]}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
