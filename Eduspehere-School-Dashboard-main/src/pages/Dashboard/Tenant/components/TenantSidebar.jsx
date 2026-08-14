/* eslint-disable react/prop-types */
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { brandIcon, routes } from "@/utils/app.constants";
import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { getTenantKindLabel } from "../utils/tenantContext.utils";

const NavItem = ({ entry, active }) => {
  const Icon = entry.icon;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        tooltip={entry.label}
        hasChildren={false}
        isActive={active}
      >
        <NavLink
          to={entry.path}
          className={active ? "tenant-nav-active" : "tenant-nav-link"}
          aria-current={active ? "page" : undefined}
        >
          <Icon />
          <span>{entry.label}</span>
        </NavLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
};

const NavigationGroup = ({ group, expanded, activePath, onToggle }) => (
  <section className={`tenant-nav-group tenant-nav-group--${group.tone}`}>
    <button
      type="button"
      className="tenant-nav-group__trigger"
      onClick={onToggle}
      aria-expanded={expanded}
    >
      <span className="tenant-nav-group__mark" aria-hidden="true" />
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-semibold">
          {group.label}
        </span>
        <span className="block truncate text-[11px] text-sidebar-foreground/55">
          {group.description}
        </span>
      </span>
      <ChevronDown
        className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`}
        aria-hidden="true"
      />
    </button>
    {expanded ? (
      <SidebarMenu className="mt-1 pl-2">
        {group.items.map((entry) => (
          <NavItem
            key={entry.path}
            entry={entry}
            active={entry.path === activePath}
          />
        ))}
      </SidebarMenu>
    ) : null}
  </section>
);

export default function TenantSidebar({ context, navigation }) {
  const { school, user } = context;
  const [openGroup, setOpenGroup] = useState(
    () => navigation.activeGroup ?? null,
  );
  useEffect(() => {
    if (navigation.activeGroup) setOpenGroup(navigation.activeGroup);
  }, [navigation.activeGroup]);

  return (
    <Sidebar variant="inset" className="tenant-sidebar">
      <SidebarHeader className="p-3">
        <NavLink
          to={routes.TENANT.routes.overview.path}
          className="flex items-center gap-3 rounded-2xl p-2 transition hover:bg-sidebar-accent/70"
        >
          <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5">
            <img
              src={school.logoUrl || brandIcon}
              alt=""
              className="size-full object-contain p-1.5"
            />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">
              {school.name}
            </span>
            <span className="block text-[11px] text-sidebar-foreground/55">
              A living school workspace
            </span>
          </span>
        </NavLink>
      </SidebarHeader>
      <SidebarContent className="px-2 pb-3">
        <p className="px-3 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/45">
          Start here
        </p>
        <SidebarMenu>
          {navigation.primary.slice(0, 1).map((entry) => (
            <NavItem
              key={entry.path}
              entry={entry}
              active={entry.path === navigation.current.path}
            />
          ))}
        </SidebarMenu>
        <div className="my-3 h-px bg-sidebar-border/70" />
        <div className="space-y-1">
          {navigation.groups.map((group) => (
            <NavigationGroup
              key={group.id}
              group={group}
              expanded={openGroup === group.id}
              activePath={navigation.current.path}
              onToggle={() =>
                setOpenGroup((current) =>
                  current === group.id ? null : group.id,
                )
              }
            />
          ))}
        </div>
      </SidebarContent>
      <SidebarFooter className="p-3">
        <NavLink
          to={routes.TENANT.routes.staffProfile.path}
          className="block rounded-2xl border border-sidebar-border/70 bg-sidebar-accent/35 p-3 transition hover:bg-sidebar-accent/70"
        >
          <p className="truncate text-sm font-semibold">{user.fullName}</p>
          <p className="mt-0.5 truncate text-xs text-sidebar-foreground/55">
            {getTenantKindLabel(user.kind)}
          </p>
        </NavLink>
      </SidebarFooter>
    </Sidebar>
  );
}
