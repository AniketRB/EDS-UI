/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";

const variants = {
  ACTIVE: "success",
  INVITED: "secondary",
  LOCKED: "destructive",
};

const SchoolUserStatusBadge = ({ status = "INVITED" }) => (
  <Badge variant={variants[status] || "outline"}>
    {String(status || "INVITED").replaceAll("_", " ")}
  </Badge>
);

export default SchoolUserStatusBadge;
