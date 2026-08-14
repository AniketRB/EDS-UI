/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { routes } from "@/utils/app.constants";
import { CheckCircle2, ShieldCheck, Trophy, UsersRound } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useTenantAdminGrowth } from "../hooks/useTenantGrowth";
import {
  canManageTenantGrowth,
  formatTenantGrowthScore,
  tenantGrowthDirectionLabels,
  tenantGrowthScoreBands,
} from "../utils/tenantGrowth.utils";
import AlertClassTeacherDialog from "./AlertClassTeacherDialog";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import TenantGrowthError from "./TenantGrowthError";
import TenantGrowthSkeleton from "./TenantGrowthSkeleton";

const AdminGrowthWorkspace = ({ tenantContext, showHeader = true }) => {
  const query = useTenantAdminGrowth(true);
  const [notice, setNotice] = useState(null);
  const canAlert = canManageTenantGrowth(tenantContext);

  if (query.isPending) return <TenantGrowthSkeleton />;
  if (query.isError) {
    return (
      <TenantGrowthError error={query.error} onRetry={() => query.refetch()} />
    );
  }

  const data = query.data;
  return (
    <div className="space-y-5">
      {showHeader ? (
        <header>
          <p className="text-sm font-medium text-primary">
            Administrator-only Growth insight
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            School Growth analytics
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            School-wide dimensions, deliberate intervention alerts, and a
            private top-performer review. Rankings and at-risk labels never
            enter a student-facing response.
          </p>
        </header>
      ) : null}

      <Alert className="bg-muted/30">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Growth information stays private</AlertTitle>
        <AlertDescription>
          Growth leaders are never published automatically. Use the Honour Board
          to recognise a student after consent is confirmed. Reasons for support
          are not included in teacher notifications.
        </AlertDescription>
      </Alert>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}

      <section>
        <div className="mb-3">
          <h2 className="font-semibold">School-wide dimensions</h2>
          <p className="text-sm text-muted-foreground">
            Fixed cycle weights and the current school average on the 1–5 scale.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {data.dimensions.map((dimension) => (
            <div
              key={dimension.code}
              className="rounded-xl border bg-background p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{dimension.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {dimension.weightPercent}% cycle weight
                  </p>
                </div>
                <Badge variant="outline">
                  {dimension.averagePercent === null
                    ? "No data"
                    : `${dimension.averagePercent.toFixed(1)}%`}
                </Badge>
              </div>
              <p className="mt-4 text-xl font-semibold">
                {formatTenantGrowthScore(dimension.averageScore)}
              </p>
              <Progress
                className="mt-3"
                value={dimension.averagePercent ?? 0}
              />
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border bg-background">
        <div className="border-b p-4">
          <h2 className="font-semibold">Interventions</h2>
          <p className="text-sm text-muted-foreground">
            Students below threshold or with a significant drop. Alerting is
            explicit, permission-gated, and idempotent per snapshot.
          </p>
        </div>
        {data.interventions.items.length ? (
          <div className="divide-y">
            {data.interventions.items.map((student) => {
              const band = tenantGrowthScoreBands[student.scoreBand];
              return (
                <div
                  key={student.studentId}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium">
                        <ActorIdentityLink
                          actor={{ userId: student.studentUserId, kind: "STUDENT", fullName: student.fullName }}
                          tenantScoped
                        />
                      </p>
                      <Badge variant="destructive">At risk</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {student.className} · Roll {student.rollNo || "not set"} ·{" "}
                      {tenantGrowthDirectionLabels[student.direction]}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${band.className}`}
                      />
                      {formatTenantGrowthScore(student.score)}
                    </span>
                    <AlertClassTeacherDialog
                      student={student}
                      disabled={
                        !canAlert ||
                        !data.interventions.availableActions.includes(
                          "ALERT_CLASS_TEACHER",
                        )
                      }
                      onCompleted={setNotice}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-3 p-6 text-sm text-muted-foreground">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            No current student meets the intervention rule.
          </div>
        )}
      </section>

      <section className="rounded-xl border bg-background">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-semibold">Top performers</h2>
            <p className="text-sm text-muted-foreground">
              Private administrator review. Nothing in this list is
              auto-published.
            </p>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to={routes.TENANT.routes.honourBoard.path}>
              <Trophy className="mr-2 h-4 w-4" /> Open deliberate recognition
            </Link>
          </Button>
        </div>
        {data.topPerformers.items.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Rank</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Growth</TableHead>
                  <TableHead>Direction</TableHead>
                  <TableHead>Publication</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topPerformers.items.map((student, index) => (
                  <TableRow key={student.studentId}>
                    <TableCell className="font-semibold">{index + 1}</TableCell>
                    <TableCell className="font-medium">
                      <ActorIdentityLink
                        actor={{ userId: student.studentUserId, kind: "STUDENT", fullName: student.fullName }}
                        tenantScoped
                      />
                    </TableCell>
                    <TableCell>{student.className}</TableCell>
                    <TableCell>
                      {formatTenantGrowthScore(student.score)}
                    </TableCell>
                    <TableCell>
                      {tenantGrowthDirectionLabels[student.direction]}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">Not auto-published</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="flex items-center gap-3 p-6 text-sm text-muted-foreground">
            <UsersRound className="h-5 w-5" /> Top performers appear after
            current Growth snapshots are available.
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminGrowthWorkspace;
