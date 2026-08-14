/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";

const statusVariants = {
  ACTIVE: "success",
  SUSPENDED: "destructive",
  TRIAL: "secondary",
};

const SchoolStatusBadge = ({ status = "TRIAL" }) => (
  <Badge variant={statusVariants[status] || "outline"}>
    {String(status || "TRIAL").replaceAll("_", " ")}
  </Badge>
);

export default SchoolStatusBadge;
