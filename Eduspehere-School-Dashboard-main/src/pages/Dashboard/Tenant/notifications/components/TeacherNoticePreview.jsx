/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import { tenantTeacherNoticeTargetLabels } from "../utils/tenantTeacherNotice.utils";

const getAudienceCopy = ({
  targetType,
  selectedClass,
  selectedStudentCount,
  classCount,
}) => {
  if (targetType === "ALL_MY_CLASSES") {
    return `${classCount} current mapped ${classCount === 1 ? "class" : "classes"}`;
  }
  if (!selectedClass) return "Select a current mapped class";
  const classLabel = getTenantTeachingClassLabel(selectedClass);
  if (targetType === "INDIVIDUAL_STUDENTS") {
    return `${selectedStudentCount} selected ${selectedStudentCount === 1 ? "student" : "students"} · ${classLabel}`;
  }
  return classLabel;
};

const TeacherNoticePreview = ({
  targetType,
  selectedClass,
  selectedStudentCount,
  classCount,
  subject,
  body,
  urgent,
}) => (
  <Card className="border-dashed bg-muted/20">
    <CardHeader className="space-y-3 pb-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">Live preview</Badge>
        <Badge variant="outline">
          {tenantTeacherNoticeTargetLabels[targetType] || "Audience"}
        </Badge>
        {urgent ? <Badge variant="destructive">Urgent</Badge> : null}
      </div>
      <CardTitle className="break-words text-lg">
        {subject?.trim() || "Your subject appears here"}
      </CardTitle>
      <p className="text-xs text-muted-foreground">
        {getAudienceCopy({
          targetType,
          selectedClass,
          selectedStudentCount,
          classCount,
        })}
      </p>
    </CardHeader>
    <CardContent className="space-y-3">
      <p className="min-h-16 whitespace-pre-wrap break-words text-sm leading-6">
        {body?.trim() || "Your message preview appears here as you type."}
      </p>
      <p className="border-t pt-3 text-xs text-muted-foreground">
        This notification will be saved in each recipient&apos;s inbox.
      </p>
    </CardContent>
  </Card>
);

export default TeacherNoticePreview;
