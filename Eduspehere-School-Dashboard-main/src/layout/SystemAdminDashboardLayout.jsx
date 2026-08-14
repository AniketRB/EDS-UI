import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import SystemAdminSidebar from "@/pages/Dashboard/SystemAdmin/components/SystemAdminSidebar";
import { useLogout } from "@/pages/Auth/hooks/useLogin";
import { getSessionKind } from "@/pages/Auth/utils/session.utils";
import { selectUser } from "@/store/slices/auth.slice";
import { routes } from "@/utils/app.constants";
import { Loader2, LogOut } from "lucide-react";
import { useSelector } from "react-redux";
import { Navigate, Outlet } from "react-router-dom";

const SystemAdminDashboardLayout = () => {
  const user = useSelector(selectUser);
  const { logutAdmin, isLogoutPending } = useLogout();

  if (getSessionKind(user) !== "SYSTEM_ADMIN") {
    return <Navigate to={routes.TENANT.routes.overview.path} replace />;
  }

  return (
    <SidebarProvider>
      <a
        href="#system-admin-main"
        className="sr-only z-50 rounded bg-background px-3 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to System Admin workspace
      </a>
      <SystemAdminSidebar user={user} />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
          <SidebarTrigger
            className="-ml-1"
            aria-label="Toggle System Admin navigation"
          />
          <Separator orientation="vertical" className="h-5" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">School management</p>
            <p className="truncate text-xs text-muted-foreground">
              Create and support school workspaces
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 gap-2"
            onClick={logutAdmin}
            disabled={isLogoutPending}
          >
            {isLogoutPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">Log out</span>
          </Button>
        </header>
        <main
          id="system-admin-main"
          className="tenant-workspace min-w-0 max-w-full flex-1 overflow-x-clip p-3 sm:p-5 lg:p-7"
        >
          <div className="mx-auto w-full min-w-0 max-w-7xl">
            <Outlet />
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
};

export default SystemAdminDashboardLayout;
