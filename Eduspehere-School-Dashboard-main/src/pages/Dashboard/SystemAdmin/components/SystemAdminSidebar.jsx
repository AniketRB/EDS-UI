/* eslint-disable react/prop-types */
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { brandIcon, routes } from "@/utils/app.constants";
import { Building2, School } from "lucide-react";
import { NavLink } from "react-router-dom";

const SystemAdminSidebar = ({ user }) => (
  <Sidebar variant="inset">
    <SidebarHeader>
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" asChild hasChildren={false}>
            <NavLink to={routes.SYSTEM_ADMIN.routes.schools.path}>
              <div className="flex aspect-square size-9 items-center justify-center overflow-hidden rounded-lg border bg-background">
                <img src={brandIcon} alt="" className="h-full w-full object-contain p-1" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">EduSphere</span>
                <span className="truncate text-xs">School management</span>
              </div>
            </NavLink>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarHeader>
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupLabel>Manage</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="Schools" hasChildren={false}>
                <NavLink
                  to={routes.SYSTEM_ADMIN.routes.schools.path}
                  className={({ isActive }) =>
                    isActive
                      ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
                      : ""
                  }
                >
                  <Building2 />
                  <span>Schools</span>
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
    <SidebarFooter>
      <div className="rounded-lg border bg-background/60 px-3 py-2 text-sm">
        <div className="flex items-center gap-2">
          <School className="h-4 w-4 text-primary" />
          <p className="truncate font-medium">{user?.fullName || "System Admin"}</p>
        </div>
        <p className="mt-1 truncate text-xs text-muted-foreground">{user?.email}</p>
      </div>
    </SidebarFooter>
  </Sidebar>
);

export default SystemAdminSidebar;
