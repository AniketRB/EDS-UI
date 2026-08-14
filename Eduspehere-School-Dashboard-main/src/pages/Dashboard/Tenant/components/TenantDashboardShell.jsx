/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { useLogout } from "@/pages/Auth/hooks/useLogin";
import { Loader2, LogOut } from "lucide-react";
import { Outlet } from "react-router-dom";
import TenantSidebar from "./TenantSidebar";
import ViewingAsBanner from "../viewing-as/components/ViewingAsBanner";
import { useTenantNavigation } from "../hooks/useTenantNavigation";
import TenantWorkspaceMap from "./TenantWorkspaceMap";
import RealtimeStatus from "@/realtime/RealtimeStatus";
import { useTenantRealtime } from "@/realtime/useTenantRealtime";

const TenantDashboardShell = ({ context, viewingAsSession }) => {
  const { logutAdmin, isLogoutPending } = useLogout();
  const isViewingAs = Boolean(viewingAsSession?.id);
  const navigation = useTenantNavigation(context);
  const realtimeStatus = useTenantRealtime({ enabled: !isViewingAs });

  return (
    <SidebarProvider>
      <a
        href="#tenant-main"
        className="sr-only z-50 rounded bg-background px-3 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to school workspace
      </a>
      <TenantSidebar context={context} navigation={navigation} />
      <SidebarInset className="min-w-0">
        <header className="tenant-topbar sticky top-0 z-20 flex h-16 items-center gap-3 border-b px-4 backdrop-blur">
          <SidebarTrigger
            className="-ml-1"
            aria-label="Toggle school navigation"
          />
          <Separator orientation="vertical" className="h-5" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {navigation.current.label}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {navigation.current.description}
              {isViewingAs ? " · read-only preview" : ""}
            </p>
          </div>
          <TenantWorkspaceMap navigation={navigation} />
          <RealtimeStatus status={realtimeStatus} />
          {isViewingAs ? (
            <Badge
              variant="outline"
              className="ml-auto border-amber-400 text-amber-800"
            >
              Read-only preview
            </Badge>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-2 rounded-full"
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
          )}
        </header>
        {isViewingAs ? (
          <ViewingAsBanner session={viewingAsSession} target={context.user} />
        ) : null}
        <main
          id="tenant-main"
          className="tenant-workspace min-w-0 max-w-full flex-1 overflow-x-clip p-3 sm:p-5 lg:p-7"
        >
          <div className="mx-auto w-full min-w-0 max-w-7xl">
            {isViewingAs ? (
              <fieldset
                disabled
                className="min-w-0 border-0 p-0 disabled:cursor-not-allowed [&_:disabled]:cursor-not-allowed [&_:disabled]:opacity-60"
                aria-label="Read-only teacher workspace"
              >
                <Outlet
                  context={{
                    tenantContext: context,
                    viewingAsSession,
                    viewingAsReadOnly: true,
                  }}
                />
              </fieldset>
            ) : (
              <Outlet
                context={{
                  tenantContext: context,
                  viewingAsSession: null,
                  viewingAsReadOnly: false,
                }}
              />
            )}
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
};

export default TenantDashboardShell;
