/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import { routes } from "@/utils/app.constants";
import { BarChart3, CalendarRange, LockKeyhole } from "lucide-react";
import { Link } from "react-router-dom";
import { canManageTenantGrowth } from "../utils/tenantGrowth.utils";
import AdminGrowthCycles from "./AdminGrowthCycles";
import AdminGrowthWorkspace from "./AdminGrowthWorkspace";

const AdminGrowthHub = ({ tenantContext }) => {
  const canManageCycles = canManageTenantGrowth(tenantContext);
  const schoolAdmin = tenantContext?.user?.kind === "SCHOOL_ADMIN";

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm font-medium text-primary">
          School Growth workspace
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Growth
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Review school patterns and manage the protected evidence cycles that
          produce Growth scores.
        </p>
      </header>

      <Tabs defaultValue="insights" className="space-y-5">
        <WorkspaceTabsList aria-label="Growth workspace">
          <WorkspaceTabsTrigger value="insights" icon={<BarChart3 />}>
            Insights
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="cycles" icon={<CalendarRange />}>
            Cycles
          </WorkspaceTabsTrigger>
        </WorkspaceTabsList>
        <TabsContent value="insights" className="mt-0">
          <AdminGrowthWorkspace
            tenantContext={tenantContext}
            showHeader={false}
          />
        </TabsContent>
        <TabsContent value="cycles" className="mt-0">
          {canManageCycles ? (
            <AdminGrowthCycles />
          ) : (
            <Alert className="bg-muted/30">
              <LockKeyhole className="h-4 w-4" />
              <AlertTitle>Growth Cycle management needs permission</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>
                  {schoolAdmin
                    ? "Manage Growth Cycles is part of the baseline School Admin role. Your account currently lacks growth:manage because its role grant has not been applied or an individual denial is active. A Principal or System Admin must restore it; you cannot change your own access."
                    : "Your current role does not include the growth:manage permission required for cycle lifecycle actions."}
                </p>
                <Button asChild type="button" size="sm" variant="outline">
                  <Link to={routes.TENANT.routes.rbac.path}>
                    Open Roles & permissions
                  </Link>
                </Button>
              </AlertDescription>
            </Alert>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminGrowthHub;
