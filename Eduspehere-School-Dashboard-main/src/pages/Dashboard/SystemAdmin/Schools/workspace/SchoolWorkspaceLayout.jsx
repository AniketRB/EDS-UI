import { Button } from "@/components/ui/button";
import { routes } from "@/utils/app.constants";
import {
  Building2,
  FileText,
  GraduationCap,
  Settings2,
  UsersRound,
} from "lucide-react";
import { Link, NavLink, Outlet, useParams } from "react-router-dom";
import SchoolErrorState from "../components/SchoolErrorState";
import { useSchoolDetails } from "../hooks/useSystemAdminSchools";
import SchoolWorkspaceHeader from "./components/SchoolWorkspaceHeader";
import SchoolWorkspaceSkeleton from "./components/SchoolWorkspaceSkeleton";

const SchoolWorkspaceLayout = () => {
  const { schoolId } = useParams();
  const query = useSchoolDetails(schoolId);

  if (query.isLoading) return <SchoolWorkspaceSkeleton />;

  if (query.isError) {
    return (
      <div className="space-y-4">
        <SchoolErrorState
          error={query.error}
          onRetry={query.refetch}
          title="School workspace could not be loaded"
        />
        <Button asChild variant="outline">
          <Link to={routes.SYSTEM_ADMIN.routes.schools.path}>Back to schools</Link>
        </Button>
      </div>
    );
  }

  const school = query.data?.school;

  if (!school) {
    return (
      <SchoolErrorState
        error={new Error("The school response did not include a school record.")}
        onRetry={query.refetch}
        title="School record is unavailable"
      />
    );
  }

  const navigation = [
    {
      label: "Overview",
      icon: Building2,
      to: routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes.overview.getPath(
        schoolId
      ),
    },
    {
      label: "School profile",
      icon: FileText,
      to: routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes.profile.getPath(
        schoolId
      ),
    },
    {
      label: "Users",
      icon: UsersRound,
      to: routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes.users.getPath(
        schoolId
      ),
    },
    {
      label: "Academic setup",
      icon: GraduationCap,
      to: routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes.academicSetup.getPath(
        schoolId
      ),
    },
    {
      label: "Configuration",
      icon: Settings2,
      to: routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes.configuration.getPath(
        schoolId
      ),
    },
  ];

  return (
    <div className="min-w-0 max-w-full space-y-5">
      <SchoolWorkspaceHeader school={school} schoolId={schoolId} />

      <nav
        aria-label="School workspace"
        className="flex max-w-full gap-1 overflow-x-auto overscroll-x-contain rounded-lg border bg-muted/30 p-1"
      >
        {navigation.map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            className={({ isActive }) =>
              `flex min-w-fit items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-background/70 hover:text-foreground"
              }`
            }
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <Outlet
        context={{
          school,
          setupProgress: query.data?.setupProgress,
          schoolId,
        }}
      />
    </div>
  );
};

export default SchoolWorkspaceLayout;
