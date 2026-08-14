/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChevronLeft, ChevronRight, UsersRound } from "lucide-react";
import { formatTenantGrowthScore } from "../../growth/utils/tenantGrowth.utils";
import { isTenantFeatureEnabled } from "../../utils/tenantContext.utils";
import ActorIdentityLink from "../../components/ActorIdentityLink";

const StaffActivityTable = ({ data, onPage, tenantContext }) => {
  const growthEnabled = isTenantFeatureEnabled(tenantContext, "growth.enabled");
  const echoEnabled = isTenantFeatureEnabled(tenantContext, "echo.enabled");
  const wallEnabled =
    isTenantFeatureEnabled(tenantContext, "classWall.enabled") ||
    isTenantFeatureEnabled(tenantContext, "schoolWall.enabled");
  const quizEnabled = isTenantFeatureEnabled(tenantContext, "quiz.enabled");
  if (!data.items.length) {
    return (
      <div className="p-8 text-center">
        <UsersRound className="mx-auto h-8 w-8 text-muted-foreground" />
        <h2 className="mt-3 font-semibold">
          No active teacher matches this view
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Try a different name. Private Work Updates and their totals are
          intentionally not searched or counted.
        </p>
      </div>
    );
  }
  return (
    <>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Teacher</TableHead>
              <TableHead>Classes</TableHead>
              {growthEnabled ? <TableHead>Avg student Growth</TableHead> : null}
              <TableHead>Resources</TableHead>
              {echoEnabled ? <TableHead>Echo review</TableHead> : null}
              <TableHead>Verifications</TableHead>
              {wallEnabled ? <TableHead>Wall posts</TableHead> : null}
              {growthEnabled ? <TableHead>At-risk actions</TableHead> : null}
              {quizEnabled ? <TableHead>Quizzes</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((row, index) => (
              <TableRow
                key={`${row.teacher.employeeNo || row.teacher.fullName}-${index}`}
              >
                <TableCell>
                  <p className="font-medium">
                    <ActorIdentityLink
                      actor={{ userId: row.teacher.userId, kind: "TEACHER", fullName: row.teacher.fullName }}
                      tenantScoped
                    />
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {row.teacher.title || "Teacher"}
                    {row.teacher.employeeNo
                      ? ` · ${row.teacher.employeeNo}`
                      : ""}
                  </p>
                </TableCell>
                <TableCell>{row.mappedClassCount}</TableCell>
                {growthEnabled ? (
                  <TableCell>
                    {formatTenantGrowthScore(row.metrics.averageStudentGrowth)}
                  </TableCell>
                ) : null}
                <TableCell>{row.metrics.resourcesShared}</TableCell>
                {echoEnabled ? (
                  <TableCell>
                    {row.metrics.echoReviewSpeedMinutes === null
                      ? "No reviews"
                      : `${Math.round(row.metrics.echoReviewSpeedMinutes)} min`}
                  </TableCell>
                ) : null}
                <TableCell>{row.metrics.achievementVerifications}</TableCell>
                {wallEnabled ? (
                  <TableCell>{row.metrics.wallPosts}</TableCell>
                ) : null}
                {growthEnabled ? (
                  <TableCell>{row.metrics.atRiskActions}</TableCell>
                ) : null}
                {quizEnabled ? (
                  <TableCell>{row.metrics.quizzesCreated}</TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-col gap-3 border-t p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground">
          {data.pagination.total} active{" "}
          {data.pagination.total === 1 ? "teacher" : "teachers"}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!data.pagination.hasPrevious}
            onClick={() => onPage(data.pagination.page - 1)}
          >
            <ChevronLeft className="mr-1 h-4 w-4" /> Previous
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!data.pagination.hasNext}
            onClick={() => onPage(data.pagination.page + 1)}
          >
            Next <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </div>
    </>
  );
};

export default StaffActivityTable;
