/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card as BaseCard,
  CardContent as BaseCardContent,
  CardDescription,
  CardHeader as BaseCardHeader,
  CardTitle as BaseCardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import {
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import { routes } from "@/utils/app.constants";
import {
  Activity,
  ArrowLeft,
  Award,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  Contact,
  GraduationCap,
  HeartHandshake,
  LockKeyhole,
  ShieldAlert,
  Sparkles,
  Trophy,
  TrendingUp,
  UserRound,
  Pencil,
} from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useOutletContext, useParams } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import {
  hasAnyTenantPermission,
  isTenantFeatureEnabled,
} from "../utils/tenantContext.utils";
import { useTenantStudentProfile } from "./hooks/useTenantStudentProfile";
import {
  formatStudentProfileDate,
  formatStudentProfileDateTime,
  formatStudentProfileScore,
} from "./utils/tenantStudentProfile.utils";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { API_ENDPOINTS } from "@/utils/api.constants";
import {
  handleDeleteRequest,
  handleGetRequest,
  handlePutRequest,
} from "@/api/common.api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import GrowthObservationDialog from "../growth/components/GrowthObservationDialog";

const SkillsMatrixPanel = ({ studentUserId, tenantContext }) => {
  const queryClient = useQueryClient();
  const queryKey = ["tenant.skills-matrix", studentUserId];
  const enabled = tenantContext?.features?.some(
    (feature) =>
      feature.key === "skillsMatrix.enabled" && feature.enabled === true,
  );
  const canManage = hasAnyTenantPermission(tenantContext, [
    PERMISSIONS.MANAGE_TENANT_ACADEMICS,
    PERMISSIONS.VIEW_ASSIGNED_GROWTH,
  ]);
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await handleGetRequest(
        API_ENDPOINTS.SCHOOL.STUDENT_SKILLS_MATRIX(studentUserId),
      );
      return response?.data ?? response;
    },
    enabled,
    retry: false,
  });
  const verify = useMutation({
    mutationFn: ({ skillId, level }) =>
      handlePutRequest(
        API_ENDPOINTS.SCHOOL.STUDENT_SKILL(studentUserId, skillId),
        {
          skill: { level },
        },
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });
  const remove = useMutation({
    mutationFn: (skillId) =>
      handleDeleteRequest(
        API_ENDPOINTS.SCHOOL.STUDENT_SKILL(studentUserId, skillId),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  if (!enabled) return null;
  if (query.isLoading) return <StudentProfileSkeleton />;
  if (query.isError)
    return (
      <TenantErrorState
        error={query.error}
        onRetry={query.refetch}
        title="Skills Matrix is unavailable"
      />
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Verified Skills Matrix</CardTitle>
        <CardDescription>
          Choose a level from 1 (emerging) to 5 (advanced). Every change is
          school-scoped and audited.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 lg:grid-cols-2">
        {(query.data?.skills ?? []).map((skill) => (
          <article key={skill.id} className="rounded-lg border p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium">{skill.name}</p>
                <p className="text-xs text-muted-foreground">
                  {skill.category}
                </p>
              </div>
              <Badge variant={skill.assessment ? "default" : "secondary"}>
                {skill.assessment
                  ? `Level ${skill.assessment.level}/5`
                  : "Not assessed"}
              </Badge>
            </div>
            {canManage ? (
              <div
                className="mt-4 flex flex-wrap gap-2"
                aria-label={`Set ${skill.name} level`}
              >
                {[1, 2, 3, 4, 5].map((level) => (
                  <Button
                    key={level}
                    type="button"
                    size="sm"
                    variant={
                      skill.assessment?.level === level ? "default" : "outline"
                    }
                    disabled={verify.isPending || remove.isPending}
                    onClick={() => verify.mutate({ skillId: skill.id, level })}
                  >
                    {level}
                  </Button>
                ))}
                {skill.assessment ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={verify.isPending || remove.isPending}
                    onClick={() => remove.mutate(skill.id)}
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
            ) : null}
          </article>
        ))}
        {verify.isError || remove.isError ? (
          <Alert variant="destructive" className="lg:col-span-2">
            <ShieldAlert className="h-4 w-4" />
            <AlertTitle>Skill update failed</AlertTitle>
            <AlertDescription>
              {verify.error?.message || remove.error?.message || "Try again."}
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
};

const Value = ({ label, value }) => (
  <div>
    <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
    <dd className="mt-1 text-sm font-medium">{value || "Not recorded"}</dd>
  </div>
);

const Card = ({ className, ...props }) => (
  <BaseCard
    className={cn("rounded-xl border-border/60 bg-card shadow-none", className)}
    {...props}
  />
);

const CardHeader = ({ className, ...props }) => (
  <BaseCardHeader className={cn("p-5 pb-3", className)} {...props} />
);

const CardContent = ({ className, ...props }) => (
  <BaseCardContent className={cn("px-5 pb-5 pt-0", className)} {...props} />
);

const CardTitle = ({ className, ...props }) => (
  <BaseCardTitle
    className={cn("text-[0.95rem] leading-5", className)}
    {...props}
  />
);

const Empty = ({ children }) => (
  <p className="rounded-lg bg-muted/40 p-5 text-sm text-muted-foreground">
    {children}
  </p>
);

const Metric = ({ label, value, helper, icon: Icon }) => (
  <Card>
    <CardContent className="flex min-h-28 items-start gap-3 p-5">
      <span className="rounded-lg border border-[#e6d3c6] bg-[#f6ece5] p-2 text-[#8b513b]">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-2xl font-semibold tracking-tight">{value}</p>
        <p className="text-sm font-medium">{label}</p>
        {helper ? (
          <p className="mt-1 text-xs text-muted-foreground">{helper}</p>
        ) : null}
      </div>
    </CardContent>
  </Card>
);

const subjectName = (row) =>
  row?.quiz?.classSubject?.subject?.name ||
  row?.resource?.classSubject?.subject?.name ||
  "General";

const StudentProfileSkeleton = () => (
  <div className="space-y-5" aria-label="Loading student profile">
    <div className="h-36 animate-pulse rounded-xl bg-muted" />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="h-28 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
    <div className="h-80 animate-pulse rounded-xl bg-muted" />
  </div>
);

const TenantStudentProfile = () => {
  const { studentUserId } = useParams();
  const { tenantContext, viewingAsReadOnly } = useOutletContext();
  const [observationNotice, setObservationNotice] = useState(null);
  const authorized =
    ["PRINCIPAL", "SCHOOL_ADMIN", "TEACHER"].includes(
      tenantContext?.user?.kind,
    ) &&
    hasAnyTenantPermission(tenantContext, [
      PERMISSIONS.VIEW_TENANT_ACADEMICS,
      PERMISSIONS.VIEW_ASSIGNED_GROWTH,
    ]);
  const query = useTenantStudentProfile(studentUserId, authorized);

  if (!authorized) return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  if (query.isLoading) return <StudentProfileSkeleton />;
  if (query.isError) {
    return (
      <TenantErrorState
        error={query.error}
        onRetry={query.refetch}
        title="Student profile is unavailable"
      />
    );
  }

  const data = query.data;
  const { student, enrollment, growth, engagement } = data;
  const teacher = tenantContext.user.kind === "TEACHER";
  const growthEnabled = isTenantFeatureEnabled(tenantContext, "growth.enabled");
  const quizEnabled = isTenantFeatureEnabled(tenantContext, "quiz.enabled");
  const sparkEnabled = isTenantFeatureEnabled(tenantContext, "spark.enabled");
  const echoEnabled = isTenantFeatureEnabled(tenantContext, "echo.enabled");
  const visibleRecentActivity = data.recentActivity.filter((event) => {
    if (event.type?.startsWith("SPARK_")) return sparkEnabled;
    if (event.type?.startsWith("ECHO_")) return echoEnabled;
    if (event.type?.startsWith("QUIZ_")) return quizEnabled;
    return true;
  });
  const backPath =
    teacher && growthEnabled
      ? routes.TENANT.routes.growth.path
      : routes.TENANT.routes.people.path;
  const scorePercent =
    growth.currentScore === null ? 0 : (growth.currentScore / 5) * 100;

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" className="-ml-3 w-fit">
        <Link to={backPath}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          {teacher && growthEnabled
            ? "Back to Growth"
            : "Back to student roster"}
        </Link>
      </Button>

      <section className="overflow-hidden rounded-2xl border border-[#d9c2b2] bg-card shadow-sm">
        <div className="bg-[linear-gradient(118deg,#6b4034_0%,#a6533d_62%,#b9763b_125%)] p-5 text-white sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/40 bg-white/15">
                {student.avatarUrl ? (
                  <img
                    src={student.avatarUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserRound className="h-8 w-8" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-2xl font-semibold sm:text-3xl">
                    {student.fullName}
                  </h1>
                  <Badge className="border-white/30 bg-white/15 text-white hover:bg-white/20">
                    {student.status}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-amber-50/90">
                  {enrollment?.classSection?.displayName || "No current class"}{" "}
                  · Roll {student.rollNo || "not set"} · Admission{" "}
                  {student.admissionNo || "not set"}
                </p>
                <p className="mt-2 text-xs text-amber-50/80">
                  Viewing scope:{" "}
                  {data.access.mode === "SCHOOL_OVERSIGHT"
                    ? "School oversight"
                    : data.access.mode === "MAPPED_CLASS"
                      ? "Mapped class"
                      : "Mapped subjects"}
                </p>
              </div>
            </div>
            {growthEnabled ? (
              <div className="min-w-48 rounded-xl border border-white/15 bg-[#4b2b21]/25 p-4 backdrop-blur-sm">
                <p className="text-xs uppercase tracking-wide text-amber-50/80">
                  Current Growth
                </p>
                <p className="mt-1 text-3xl font-semibold">
                  {formatStudentProfileScore(growth.currentScore)}
                </p>
                <p className="text-sm text-amber-50/80">
                  {growth.currentState || "State unavailable"}
                </p>
                <Progress
                  value={scorePercent}
                  className="mt-3 bg-white/20 [&>div]:bg-amber-50"
                />
              </div>
            ) : null}
            {data.allowedActions.editProfile ? (
              <Button
                asChild
                variant="secondary"
                className="bg-white text-[#6b4034] hover:bg-amber-50"
              >
                <Link
                  to={routes.TENANT.routes.studentProfileEdit.getPath(
                    studentUserId,
                  )}
                >
                  <Pencil className="h-4 w-4" /> Edit student record
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      {!data.access.contactVisible ? (
        <Alert>
          <LockKeyhole className="h-4 w-4" />
          <AlertTitle>Contact information is restricted</AlertTitle>
          <AlertDescription>
            Subject-mapped teachers receive the academic profile only. Guardian
            and personal contact details remain available to class teachers and
            authorized school administrators.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {growthEnabled ? (
          <>
            <Metric
              icon={Trophy}
              label="Accumulated points"
              value={growth.accumulatedPoints.toLocaleString()}
              helper="Live total; no cycle wait"
            />
            <Metric
              icon={TrendingUp}
              label="Personal best"
              value={formatStudentProfileScore(growth.personalBestScore)}
              helper="Growth score out of 5"
            />
          </>
        ) : null}
        {quizEnabled ? (
          <Metric
            icon={BookOpenCheck}
            label="Quiz attempts"
            value={engagement.quizAttemptCount}
            helper="Within your academic scope"
          />
        ) : null}
        {sparkEnabled ? (
          <Metric
            icon={Sparkles}
            label="Spark streak"
            value={engagement.spark.currentStreak}
            helper={`Best streak ${engagement.spark.bestStreak}`}
          />
        ) : null}
        <Metric
          icon={Award}
          label="Verified achievements"
          value={data.achievements.length}
          helper={`${data.badges.length} recent badges`}
        />
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <WorkspaceTabsList>
          <WorkspaceTabsTrigger value="overview">Overview</WorkspaceTabsTrigger>
          {growthEnabled ? (
            <WorkspaceTabsTrigger value="growth">Growth</WorkspaceTabsTrigger>
          ) : null}
          <WorkspaceTabsTrigger value="academics">
            Academics
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="engagement">
            Engagement
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="recognition">
            Recognition
          </WorkspaceTabsTrigger>
          {tenantContext?.features?.some(
            (feature) =>
              feature.key === "skillsMatrix.enabled" &&
              feature.enabled === true,
          ) ? (
            <WorkspaceTabsTrigger value="skills">Skills</WorkspaceTabsTrigger>
          ) : null}
          <WorkspaceTabsTrigger value="observations">
            Observations
          </WorkspaceTabsTrigger>
          {data.safeguarding ? (
            <WorkspaceTabsTrigger value="support">Support</WorkspaceTabsTrigger>
          ) : null}
        </WorkspaceTabsList>

        <TabsContent value="overview" className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5" /> Student identity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-5 sm:grid-cols-2">
                <Value label="Student code" value={student.studentCode} />
                <Value label="Admission number" value={student.admissionNo} />
                <Value label="Roll number" value={student.rollNo} />
                <Value label="Gender" value={student.gender} />
                <Value
                  label="Date of birth"
                  value={formatStudentProfileDate(student.dateOfBirth)}
                />
                <Value
                  label="Last login"
                  value={formatStudentProfileDateTime(student.lastLoginAt)}
                />
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5" /> Current enrollment
              </CardTitle>
            </CardHeader>
            <CardContent>
              {enrollment ? (
                <dl className="grid gap-5 sm:grid-cols-2">
                  <Value
                    label="Class"
                    value={enrollment.classSection?.displayName}
                  />
                  <Value
                    label="Academic year"
                    value={enrollment.academicYear?.name}
                  />
                  <Value label="Room" value={enrollment.classSection?.roomNo} />
                  <Value
                    label="Joined"
                    value={formatStudentProfileDate(enrollment.joinedOn)}
                  />
                </dl>
              ) : (
                <Empty>No current enrollment is recorded.</Empty>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HeartHandshake className="h-5 w-5" /> Aspirations & interests
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Value label="Aspiration" value={student.aspiration} />
              <div className="flex flex-wrap gap-2">
                {student.interests.length ? (
                  student.interests.map((interest) => (
                    <Badge key={interest} variant="secondary">
                      {interest}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">
                    No interests recorded.
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Contact className="h-5 w-5" /> Contact & guardian
              </CardTitle>
            </CardHeader>
            <CardContent>
              {student.contact ? (
                <dl className="grid gap-5 sm:grid-cols-2">
                  <Value label="Email" value={student.contact.email} />
                  <Value label="Phone" value={student.contact.phone} />
                  <Value
                    label="Guardian"
                    value={student.contact.guardianName}
                  />
                  <Value
                    label="Guardian phone"
                    value={student.contact.guardianPhone}
                  />
                </dl>
              ) : (
                <Empty>Contact information is outside your access scope.</Empty>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {growthEnabled ? (
          <TabsContent value="growth" className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Current dimensions</CardTitle>
                <CardDescription>
                  Latest computed Growth inputs and guidance.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {growth.latest?.dimensions?.length ? (
                  growth.latest.dimensions.map((dimension) => (
                    <div key={dimension.code}>
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="font-medium">{dimension.name}</span>
                        <span>
                          {formatStudentProfileScore(dimension.value)}
                        </span>
                      </div>
                      <Progress
                        className="mt-2"
                        value={
                          dimension.value === null
                            ? 0
                            : (Number(dimension.value) / 5) * 100
                        }
                      />
                      {dimension.insight ? (
                        <p className="mt-2 text-xs text-muted-foreground">
                          {dimension.insight}
                        </p>
                      ) : null}
                      {dimension.actionableTip ? (
                        <p className="mt-1 text-xs font-medium text-primary">
                          Next step: {dimension.actionableTip}
                        </p>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <Empty>No Growth dimensions have been calculated.</Empty>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Growth history</CardTitle>
                <CardDescription>
                  Most recent six computed cycles.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {growth.history.length ? (
                  growth.history.map((snapshot) => (
                    <div
                      key={snapshot.id}
                      className="flex items-start justify-between gap-4 rounded-lg border p-3"
                    >
                      <div>
                        <p className="font-medium">
                          Cycle {snapshot.cycle?.cycleNumber}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatStudentProfileDate(snapshot.computedAt)} ·{" "}
                          {snapshot.direction}
                        </p>
                        {snapshot.summary ? (
                          <p className="mt-1 text-sm">{snapshot.summary}</p>
                        ) : null}
                      </div>
                      <Badge variant="outline">
                        {formatStudentProfileScore(snapshot.score)}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <Empty>No Growth history is available.</Empty>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        <TabsContent value="academics" className="grid gap-4 xl:grid-cols-3">
          {quizEnabled ? (
            <Card>
              <CardHeader>
                <CardTitle>Quiz results</CardTitle>
                <CardDescription>Ten most recent attempts.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.academics.quizAttempts.length ? (
                  data.academics.quizAttempts.map((attempt) => (
                    <div key={attempt.id} className="rounded-lg border p-3">
                      <div className="flex justify-between gap-3">
                        <p className="font-medium">{attempt.quiz?.title}</p>
                        <Badge variant="outline">
                          {attempt.percent === null
                            ? "Not scored"
                            : `${attempt.percent}%`}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {subjectName(attempt)} ·{" "}
                        {formatStudentProfileDate(attempt.submittedAt)}
                      </p>
                    </div>
                  ))
                ) : (
                  <Empty>No quiz attempts in your academic scope.</Empty>
                )}
              </CardContent>
            </Card>
          ) : null}
          <Card>
            <CardHeader>
              <CardTitle>Learning activity responses</CardTitle>
              <CardDescription>Recent submission outcomes.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.academics.homeworkSubmissions.length ? (
                data.academics.homeworkSubmissions.map((submission) => (
                  <div key={submission.id} className="rounded-lg border p-3">
                    <div className="flex justify-between gap-3">
                      <p className="font-medium">
                        {submission.resource?.title}
                      </p>
                      <Badge variant="outline">{submission.status}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {subjectName(submission)} ·{" "}
                      {formatStudentProfileDate(submission.submittedAt)}
                    </p>
                    {submission.feedback ? (
                      <p className="mt-2 text-sm">{submission.feedback}</p>
                    ) : null}
                  </div>
                ))
              ) : (
                <Empty>No homework submissions in your academic scope.</Empty>
              )}
            </CardContent>
          </Card>
          {sparkEnabled ? (
            <Card>
              <CardHeader>
                <CardTitle>Learning activities acknowledged</CardTitle>
                <CardDescription>Recent acknowledgements.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.academics.resourceAcknowledgements.length ? (
                  data.academics.resourceAcknowledgements.map(
                    (acknowledgement) => (
                      <div
                        key={acknowledgement.id}
                        className="rounded-lg border p-3"
                      >
                        <p className="font-medium">
                          {acknowledgement.resource?.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {subjectName(acknowledgement)} ·{" "}
                          {formatStudentProfileDate(
                            acknowledgement.acknowledgedAt,
                          )}
                        </p>
                      </div>
                    ),
                  )
                ) : (
                  <Empty>No resource acknowledgements in your scope.</Empty>
                )}
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="engagement" className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Spark participation</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-5 sm:grid-cols-2">
                <Value
                  label="Current streak"
                  value={String(engagement.spark.currentStreak)}
                />
                <Value
                  label="Best streak"
                  value={String(engagement.spark.bestStreak)}
                />
                <Value
                  label="Responses"
                  value={String(engagement.spark.responseCount)}
                />
                <Value
                  label="Last participation"
                  value={formatStudentProfileDate(
                    engagement.spark.lastParticipationDate,
                  )}
                />
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
              <CardDescription>
                Neutral school-system events only.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {visibleRecentActivity.length ? (
                visibleRecentActivity.map((event) => (
                  <div key={event.id} className="flex gap-3 border-b pb-3">
                    <Activity className="mt-0.5 h-4 w-4 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{event.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {event.scope}
                        {event.growthDimension
                          ? ` · Growth dimension ${event.growthDimension}`
                          : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatStudentProfileDateTime(event.occurredAt)}
                      </p>
                    </div>
                    {event.points ? (
                      <Badge
                        variant={event.points > 0 ? "default" : "secondary"}
                      >
                        {event.points > 0 ? "+" : ""}
                        {event.points} points
                      </Badge>
                    ) : null}
                  </div>
                ))
              ) : (
                <Empty>No recent student activity is available.</Empty>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="recognition" className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Verified achievements</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.achievements.length ? (
                data.achievements.map((achievement) => (
                  <div key={achievement.id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{achievement.title}</p>
                      <Badge variant="secondary">{achievement.category}</Badge>
                      {achievement.awardedPoints !== null ? (
                        <Badge variant="outline">
                          +{achievement.awardedPoints} points
                        </Badge>
                      ) : null}
                    </div>
                    {achievement.description ? (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {achievement.description}
                      </p>
                    ) : null}
                    <p className="mt-2 text-xs text-muted-foreground">
                      Verified{" "}
                      {formatStudentProfileDate(achievement.verifiedAt)}
                      {achievement.growthWeight !== null
                        ? ` · ${achievement.growthWeight}% Participation & Growth weight`
                        : ""}
                    </p>
                  </div>
                ))
              ) : (
                <Empty>No verified achievements are recorded.</Empty>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Badges</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {data.badges.length ? (
                data.badges.map((badge) => (
                  <Badge key={badge.id} variant="outline" className="px-3 py-2">
                    <Award className="mr-1.5 h-3.5 w-3.5" />
                    {badge.label}
                  </Badge>
                ))
              ) : (
                <Empty>No badges are recorded.</Empty>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="skills">
          <SkillsMatrixPanel
            studentUserId={studentUserId}
            tenantContext={tenantContext}
          />
        </TabsContent>

        <TabsContent value="observations">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle>Teacher observations</CardTitle>
                <CardDescription>
                  {data.access.observationScope === "SCHOOL"
                    ? "Authorized school-wide observation history."
                    : "Only observations authored by you are visible."}
                </CardDescription>
              </div>
              {teacher &&
              growthEnabled &&
              data.allowedActions.addObservation ? (
                <GrowthObservationDialog
                  student={{
                    studentId: student.id,
                    studentUserId: student.userId,
                    fullName: student.fullName,
                  }}
                  disabled={viewingAsReadOnly}
                  onCompleted={setObservationNotice}
                />
              ) : null}
            </CardHeader>
            <CardContent className="space-y-3">
              {observationNotice ? (
                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertTitle>{observationNotice.title}</AlertTitle>
                  <AlertDescription>
                    {observationNotice.message}
                  </AlertDescription>
                </Alert>
              ) : null}
              {data.observations.length ? (
                data.observations.map((observation) => (
                  <div key={observation.id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {(observation.tags?.length
                        ? observation.tags.map(({ tag }) => tag)
                        : [observation.tag].filter(Boolean)
                      ).map((tag) => (
                        <Badge
                          key={tag.slug}
                          variant={
                            tag.type === "CONCERN" ? "destructive" : "secondary"
                          }
                        >
                          {tag.label}
                        </Badge>
                      ))}
                      <Badge variant="outline">
                        Rating {observation.rating}/10
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {observation.teacher?.fullName} · Cycle{" "}
                        {observation.cycle?.cycleNumber} ·{" "}
                        {formatStudentProfileDate(observation.createdAt)}
                      </span>
                    </div>
                    {observation.note ? (
                      <p className="mt-2 text-sm">{observation.note}</p>
                    ) : null}
                  </div>
                ))
              ) : (
                <Empty>No observations are visible in your scope.</Empty>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {data.safeguarding ? (
          <TabsContent value="support" className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5" /> Concern escalations
                </CardTitle>
                <CardDescription>
                  Restricted to authorized school oversight.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.safeguarding.concerns.length ? (
                  data.safeguarding.concerns.map((concern) => (
                    <div key={concern.id} className="rounded-lg border p-3">
                      <div className="flex justify-between gap-3">
                        <p className="font-medium">
                          {concern.tier.replaceAll("_", " ")}
                        </p>
                        <Badge variant="outline">{concern.status}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Cycle {concern.cycle?.cycleNumber} · Opened{" "}
                        {formatStudentProfileDate(concern.openedAt)}
                      </p>
                    </div>
                  ))
                ) : (
                  <Empty>No concern escalations are recorded.</Empty>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Disciplinary records</CardTitle>
                <CardDescription>
                  Formal, administrator-owned records only.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.safeguarding.incidents.length ? (
                  data.safeguarding.incidents.map((incident) => (
                    <div key={incident.id} className="rounded-lg border p-3">
                      <div className="flex justify-between gap-3">
                        <p className="font-medium">{incident.title}</p>
                        <Badge variant="outline">
                          {incident.resolved ? "Resolved" : "Open"}
                        </Badge>
                      </div>
                      {incident.description ? (
                        <p className="mt-2 text-sm text-muted-foreground">
                          {incident.description}
                        </p>
                      ) : null}
                      <p className="mt-2 text-xs text-muted-foreground">
                        {formatStudentProfileDate(incident.createdAt)}
                      </p>
                    </div>
                  ))
                ) : (
                  <Empty>No formal disciplinary records are recorded.</Empty>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
};

export default TenantStudentProfile;
