/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/app.constants";
import { ArrowLeft, Building2 } from "lucide-react";
import { Link } from "react-router-dom";
import SchoolStatusBadge from "../../components/SchoolStatusBadge";
import DemoSchoolBadge from "../../demo/components/DemoSchoolBadge";
import SchoolStatusAction from "./SchoolStatusAction";

const SchoolWorkspaceHeader = ({ school, schoolId }) => (
  <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
    <div className="min-w-0 space-y-3">
      <Button asChild variant="ghost" size="sm" className="-ml-3 w-fit">
        <Link to={routes.SYSTEM_ADMIN.routes.schools.path}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          All schools
        </Link>
      </Button>
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
          <Building2 className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-words text-2xl font-bold tracking-tight">
              {school.name}
            </h1>
            <SchoolStatusBadge status={school.status} />
            <DemoSchoolBadge school={school} />
          </div>
          <p className="text-sm text-muted-foreground">
            {school.code || school.slug || "Tenant identifiers are being prepared"}
          </p>
        </div>
      </div>
    </div>

    <SchoolStatusAction school={school} schoolId={schoolId} />
  </div>
);

export default SchoolWorkspaceHeader;
