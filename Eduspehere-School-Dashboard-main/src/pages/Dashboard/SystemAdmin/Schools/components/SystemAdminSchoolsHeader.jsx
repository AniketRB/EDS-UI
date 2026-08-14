/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Settings2 } from "lucide-react";

const SystemAdminSchoolsHeader = ({ total, children }) => (
  <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
    <div>
      <Badge variant="secondary" className="mb-3 gap-1">
        <Settings2 className="h-3.5 w-3.5" />
        System Admin
      </Badge>
      <h1 className="text-2xl font-bold tracking-tight">School Provisioning</h1>
      <p className="max-w-2xl text-sm text-muted-foreground">
        Create a tenant with the minimum required information, then continue
        setup in its dedicated school workspace.
      </p>
      {Number.isFinite(total) ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {total} {total === 1 ? "school" : "schools"} registered
        </p>
      ) : null}
    </div>
    {children}
  </div>
);

export default SystemAdminSchoolsHeader;
