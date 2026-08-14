/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";

const statusClasses = {
  ACTIVE: "border-emerald-200 bg-emerald-50 text-emerald-800",
  INVITED: "border-blue-200 bg-blue-50 text-blue-800",
  INACTIVE: "border-slate-200 bg-slate-50 text-slate-700",
  LOCKED: "border-amber-200 bg-amber-50 text-amber-800",
  ARCHIVED: "border-slate-200 bg-slate-100 text-slate-700",
};

const TenantUserStatusBadge = ({ status }) => (
  <Badge variant="outline" className={statusClasses[status] || ""}>
    {status || "UNKNOWN"}
  </Badge>
);

export default TenantUserStatusBadge;
