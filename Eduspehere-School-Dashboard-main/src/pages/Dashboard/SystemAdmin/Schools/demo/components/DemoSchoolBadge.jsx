/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Sparkles } from "lucide-react";
import { isDemoSchool } from "../utils/demoSchool.utils";

const DemoSchoolBadge = ({ school, className = "" }) => {
  if (!isDemoSchool(school)) return null;

  return (
    <Badge
      variant="secondary"
      className={`gap-1 border border-blue-200 bg-blue-50 text-blue-800 ${className}`}
    >
      <Sparkles className="h-3 w-3" />
      Managed demo
    </Badge>
  );
};

export default DemoSchoolBadge;
