/* eslint-disable react/prop-types */
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart3, BookOpenCheck } from "lucide-react";
import {
  formatStaffProfileDate,
  formatStaffProfileMetric,
} from "../utils/staffProfile.utils";
import { isTenantFeatureEnabled } from "../../utils/tenantContext.utils";

const MetricGrid = ({ items }) => (
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {items.map((item) => (
      <div key={item.label} className="rounded-lg border bg-muted/20 p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {item.label}
        </p>
        <p className="mt-2 text-2xl font-semibold">{item.value}</p>
      </div>
    ))}
  </div>
);

export const TeacherAssignmentsCard = ({ assignments }) => (
  <Card>
    <CardHeader>
      <div className="flex items-center gap-2">
        <BookOpenCheck className="h-5 w-5 text-primary" />
        <CardTitle>Assigned classes</CardTitle>
      </div>
      <CardDescription>
        Current administrator-managed class and subject mappings.
      </CardDescription>
    </CardHeader>
    <CardContent className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-medium">Class responsibilities</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {assignments.classes.length ? (
            assignments.classes.map((assignment) => (
              <div
                key={`${assignment.classSection.id}-${assignment.role}`}
                className="rounded-lg border p-3"
              >
                <p className="font-medium">
                  {assignment.classSection.displayName}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {assignment.classSection.academicYear.name}
                </p>
                <Badge variant="secondary" className="mt-3">
                  {assignment.role.replaceAll("_", " ")}
                  {assignment.isPrimary ? " · Primary" : ""}
                </Badge>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              No current class assignment.
            </p>
          )}
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">Subject mappings</p>
        <div className="flex flex-wrap gap-2">
          {assignments.subjects.length ? (
            assignments.subjects.map((mapping) => (
              <Badge key={mapping.classSubject.id} variant="outline">
                {mapping.classSubject.classSection.displayName} ·{" "}
                {mapping.classSubject.subject.name}
              </Badge>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              No current subject mapping.
            </p>
          )}
        </div>
      </div>
    </CardContent>
  </Card>
);

export const StaffMetricsCard = ({ data, tenantContext }) => {
  const teacher = data.user.kind === "TEACHER";
  const growthEnabled = isTenantFeatureEnabled(tenantContext, "growth.enabled");
  const echoEnabled = isTenantFeatureEnabled(tenantContext, "echo.enabled");
  const wallEnabled =
    isTenantFeatureEnabled(tenantContext, "classWall.enabled") ||
    isTenantFeatureEnabled(tenantContext, "schoolWall.enabled");
  const quizEnabled = isTenantFeatureEnabled(tenantContext, "quiz.enabled");
  const metrics = teacher
    ? [
        growthEnabled && {
          label: "Avg student Growth",
          value: formatStaffProfileMetric(
            data.performance.avgStudentGrowth,
            "/5",
          ),
        },
        echoEnabled && {
          label: "Learning activities shared",
          value: formatStaffProfileMetric(data.performance.resourcesShared),
        },
        wallEnabled && {
          label: "Echo review speed",
          value: formatStaffProfileMetric(
            data.performance.echoReviewSpeedMinutes,
            " min",
          ),
        },
        growthEnabled && {
          label: "Achievement verifications",
          value: formatStaffProfileMetric(
            data.performance.achievementVerifications,
          ),
        },
        quizEnabled && {
          label: "School Wall posts",
          value: formatStaffProfileMetric(data.performance.wallPosts),
        },
        quizEnabled && {
          label: "At-risk actions",
          value: formatStaffProfileMetric(data.performance.atRiskActions),
        },
        {
          label: "Quizzes created",
          value: formatStaffProfileMetric(data.performance.quizzesCreated),
        },
        {
          label: "Average attempt rate",
          value: formatStaffProfileMetric(data.performance.attemptRate, "%"),
        },
      ].filter(Boolean)
    : [
        growthEnabled && {
          label: "Active students",
          value: formatStaffProfileMetric(data.health.activeStudents),
        },
        isTenantFeatureEnabled(tenantContext, "schoolWall.enabled") && {
          label: "Active teachers",
          value: formatStaffProfileMetric(data.health.activeTeachers),
        },
        growthEnabled && {
          label: "Active classes",
          value: formatStaffProfileMetric(data.health.activeClasses),
        },
        {
          label: "Open anomalies",
          value: formatStaffProfileMetric(data.health.unresolvedAnomalies),
        },
        {
          label: "Pending Wall posts",
          value: formatStaffProfileMetric(data.health.pendingWallPosts),
        },
        {
          label: "Average Growth",
          value: formatStaffProfileMetric(data.health.averageGrowthScore, "/5"),
        },
      ].filter(Boolean);
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          <CardTitle>
            {teacher ? "Performance snapshot" : "School health"}
          </CardTitle>
        </div>
        <CardDescription>
          {teacher
            ? `${formatStaffProfileDate(data.performance.periodStart)} to ${formatStaffProfileDate(data.performance.periodEnd)}`
            : "Live school-level operational statistics."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <MetricGrid items={metrics} />
        {teacher ? (
          <p className="mt-4 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
            {data.privacy}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
};
