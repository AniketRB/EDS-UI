/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { tenantDropStatusLabels } from "../utils/tenantDrop.utils";

const statusClassNames = {
  REVIEWING: "border-amber-200 bg-amber-50 text-amber-800",
  ADDRESSED: "border-emerald-200 bg-emerald-50 text-emerald-800",
  ESCALATED: "border-rose-200 bg-rose-50 text-rose-800",
  ARCHIVED: "border-slate-200 bg-slate-100 text-slate-700",
};

const TenantDropStatusBadge = ({ status }) => (
  <Badge variant="outline" className={statusClassNames[status] || ""}>
    {tenantDropStatusLabels[status] || status}
  </Badge>
);

export default TenantDropStatusBadge;
