import {
  getAchievementCategories,
  getOwnAchievements,
  submitStudentAchievement,
} from "@/api/achievement.api";
import { handleGetRequest } from "@/api/common.api";
import {
  getOwnStudentProfile,
  getOwnStudentResume,
} from "@/api/student-profile.api";
import FeatureUnavailable from "@/components/common/FeatureUnavailable";
import ReadOnlyPreviewNotice from "@/components/common/ReadOnlyPreviewNotice";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import StudentMediaVaultPicker from "@/components/media/StudentMediaVaultPicker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/workspace-tabs";
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { useViewingAs } from "@/hooks/useViewingAs";
import StudentProfileOverview from "@/pages/Profile/components/StudentProfileOverview";
import StudentResumeDownloadPanel from "@/pages/Profile/components/StudentResumeDownloadPanel";
import StudentProfileEditDialog from "@/pages/Profile/components/StudentProfileEditDialog";
import { achievementSubmissionSchema } from "@/schemas/achievement.schemas";
import {
  ACHIEVEMENT_REVIEW_DISPLAY_STATUSES,
  createAchievementIdempotencyKey,
} from "@/utils/achievements";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  isStudentResumeEligible,
  triggerStudentResumeDownload,
} from "@/utils/student-resume";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  Activity,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ExternalLink,
  RefreshCw,
  Send,
  ShieldCheck,
  ListChecks,
  UserRound,
} from "lucide-react";
import PropTypes from "prop-types";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const statusCopy = {
  ALL: "All states",
  UNDER_REVIEW: "Under review",
  ADDITIONAL_REVIEW: "Additional review",
  NOT_VERIFIED: "Not verified",
  VERIFIED: "Verified",
};

const statusVariant = {
  UNDER_REVIEW: "warning",
  ADDITIONAL_REVIEW: "warning",
  NOT_VERIFIED: "secondary",
  VERIFIED: "success",
};

const profileTabClassName =
  "min-w-fit gap-1 px-2 text-xs [&>span]:hidden sm:min-w-28 sm:gap-2 sm:px-3 sm:text-sm sm:[&>span]:inline-flex";

const safeSubmissionError = (error) => {
  const message = error?.message || error?.errors?.[0]?.message || "";
  if (/current active student/i.test(message)) {
    return "A current active student enrollment is required before submitting an achievement.";
  }
  if (/permission/i.test(message)) {
    return "Achievement submission is not available to this student account.";
  }
  return "Your achievement could not be submitted. Your draft is still here; try again.";
};

const AchievementPagination = ({ pagination, onPageChange }) => {
  if (
    pagination.totalPages <= 1 &&
    !pagination.hasPrevious &&
    !pagination.hasNext
  ) {
    return null;
  }
  return (
    <nav
      aria-label="Achievement pages"
      className="mt-5 flex items-center justify-between gap-3 border-t pt-4"
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!pagination.hasPrevious}
        onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
      >
        <ChevronLeft aria-hidden="true" /> Previous
      </Button>
      <p className="text-xs text-muted-foreground">
        Page {pagination.page} of {pagination.totalPages}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!pagination.hasNext}
        onClick={() => onPageChange(pagination.page + 1)}
      >
        Next <ChevronRight aria-hidden="true" />
      </Button>
    </nav>
  );
};

AchievementPagination.propTypes = {
  pagination: PropTypes.shape({
    page: PropTypes.number.isRequired,
    totalPages: PropTypes.number.isRequired,
    hasPrevious: PropTypes.bool.isRequired,
    hasNext: PropTypes.bool.isRequired,
  }).isRequired,
  onPageChange: PropTypes.func.isRequired,
};

const AchievementCard = ({ achievement, currentUserName }) => (
  <article className="rounded-xl border bg-slate-50 p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{achievement.category}</Badge>
          <Badge variant={statusVariant[achievement.displayStatus]}>
            {statusCopy[achievement.displayStatus]}
          </Badge>
          {achievement.awardedPoints !== null ? (
            <Badge variant="success">+{achievement.awardedPoints} points</Badge>
          ) : (
            <Badge variant="secondary">
              {achievement.pointRange.min}–{achievement.pointRange.max} points
            </Badge>
          )}
        </div>
        <h3 className="mt-3 font-semibold text-slate-950">
          {achievement.title}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          {achievement.classSection?.displayName || "Class not available"} ·{" "}
          {dateFormatter.format(new Date(achievement.createdAt))}
        </p>
      </div>
    </div>
    {achievement.description ? (
      <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">
        {achievement.description}
      </p>
    ) : null}
    <a
      href={achievement.evidenceUrl}
      target="_blank"
      rel="noreferrer noopener"
      className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
    >
      Open HTTPS evidence{" "}
      <ExternalLink className="size-3.5" aria-hidden="true" />
    </a>
    <div className="mt-4 rounded-lg border bg-white p-3 text-xs leading-5 text-muted-foreground">
      <p>
        {achievement.submittedBy.kind === "STUDENT" &&
        achievement.submittedBy.fullName === currentUserName
          ? "Submitted by you"
          : `Submitted by ${achievement.submittedBy.fullName}`}
      </p>
      {achievement.displayStatus === "UNDER_REVIEW" ? (
        <p>Your evidence is awaiting school review.</p>
      ) : null}
      {achievement.displayStatus === "ADDITIONAL_REVIEW" ? (
        <p>Your evidence is receiving an additional independent review.</p>
      ) : null}
      {achievement.displayStatus === "NOT_VERIFIED" ? (
        <p>
          This entry was not verified. You can submit clearer evidence as a new
          entry.
        </p>
      ) : null}
      {achievement.displayStatus === "VERIFIED" ? (
        <p>
          This award is stored in your point registry and contributes through
          the category’s {achievement.growthWeight}% Participation &amp; Growth
          weight.
        </p>
      ) : null}
    </div>
  </article>
);

AchievementCard.propTypes = {
  achievement: PropTypes.shape({
    title: PropTypes.string.isRequired,
    category: PropTypes.string.isRequired,
    awardedPoints: PropTypes.number,
    pointRange: PropTypes.shape({
      min: PropTypes.number.isRequired,
      max: PropTypes.number.isRequired,
    }).isRequired,
    growthWeight: PropTypes.number.isRequired,
    description: PropTypes.string,
    evidenceUrl: PropTypes.string.isRequired,
    displayStatus: PropTypes.oneOf([
      "UNDER_REVIEW",
      "ADDITIONAL_REVIEW",
      "NOT_VERIFIED",
      "VERIFIED",
    ]).isRequired,
    createdAt: PropTypes.string.isRequired,
    classSection: PropTypes.shape({ displayName: PropTypes.string.isRequired }),
    submittedBy: PropTypes.shape({
      fullName: PropTypes.string.isRequired,
      kind: PropTypes.oneOf(["STUDENT", "TEACHER"]).isRequired,
    }).isRequired,
  }).isRequired,
  currentUserName: PropTypes.string.isRequired,
};

const StudentProfilePage = () => {
  const { context, capability } = useSchoolContext();
  const { isReadOnly } = useViewingAs();
  const profileCapability = capability("profile");
  const achievementCapability = capability("achievements");
  const skillsCapability = capability("skills");
  const queryClient = useQueryClient();
  const pendingSubmission = useRef(null);
  const [displayStatus, setDisplayStatus] = useState("UNDER_REVIEW");
  const [page, setPage] = useState(1);
  const [activeSection, setActiveSection] = useState("overview");
  const form = useForm({
    resolver: zodResolver(achievementSubmissionSchema),
    defaultValues: {
      title: "",
      categoryId: "",
      description: "",
      evidenceAssetId: "",
    },
  });

  const profileQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.STUDENT_PROFILE, "me", 50],
    queryFn: () => getOwnStudentProfile({ activityLimit: 50 }),
    enabled: profileCapability.available,
    retry: false,
    staleTime: 60 * 1000,
  });
  const achievementsQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.ACHIEVEMENTS, displayStatus, page],
    queryFn: () => getOwnAchievements({ page, displayStatus }),
    enabled:
      profileCapability.available &&
      achievementCapability.available &&
      activeSection === "achievements",
    retry: false,
  });
  const achievementCategoriesQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.ACHIEVEMENT_CATEGORIES],
    queryFn: getAchievementCategories,
    enabled:
      achievementCapability.available && activeSection === "achievements",
    retry: false,
  });
  const skillsQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.SKILLS_MATRIX, "me"],
    queryFn: async () => {
      const response = await handleGetRequest(
        API_ENDPOINTS.SCHOOL.SKILLS_MATRIX,
      );
      return response?.data ?? response;
    },
    enabled: skillsCapability.available && activeSection === "skills",
    retry: false,
  });
  const submissionMutation = useMutation({
    mutationFn: (values) => {
      const parsed = achievementSubmissionSchema.parse(values);
      const fingerprint = JSON.stringify(parsed);
      if (pendingSubmission.current?.fingerprint !== fingerprint) {
        pendingSubmission.current = {
          fingerprint,
          idempotencyKey: createAchievementIdempotencyKey(),
        };
      }
      return submitStudentAchievement({
        values: parsed,
        idempotencyKey: pendingSubmission.current.idempotencyKey,
      });
    },
    onSuccess: () => {
      pendingSubmission.current = null;
      form.reset();
      setDisplayStatus("UNDER_REVIEW");
      setPage(1);
      void queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.SCHOOL.ACHIEVEMENTS],
      });
      void queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.SCHOOL.STUDENT_PROFILE],
      });
    },
    onError: (error) => {
      if (/already used for another achievement/i.test(error?.message || "")) {
        pendingSubmission.current = null;
      }
    },
  });
  const resumeMutation = useMutation({
    mutationFn: async () => {
      const resume = await getOwnStudentResume();
      triggerStudentResumeDownload(resume);
      return resume.fileName;
    },
  });

  if (!profileCapability.available) {
    return <FeatureUnavailable capabilityKey="profile" title="My profile" />;
  }

  if (profileQuery.isLoading) {
    return (
      <main
        className="flex min-h-72 items-center justify-center gap-3 p-6"
        role="status"
      >
        <LoadingSpinner /> Loading your profile...
      </main>
    );
  }

  if (profileQuery.isError && !profileQuery.data) {
    return (
      <main className="p-4 sm:p-6">
        <Card className="mx-auto max-w-xl">
          <CardContent className="p-10 text-center">
            <CircleAlert
              className="mx-auto size-9 text-red-600"
              aria-hidden="true"
            />
            <h1 className="mt-4 text-xl font-semibold">Profile unavailable</h1>
            <p className="mt-2 text-sm text-muted-foreground" role="alert">
              Your own student profile could not be loaded.
            </p>
            <Button
              type="button"
              className="mt-5"
              onClick={() => profileQuery.refetch()}
            >
              <RefreshCw aria-hidden="true" /> Retry
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  const userName = profileQuery.data.profile.fullName;
  const roleNames = context.roles.map((role) => role.name).filter(Boolean);
  const resumeEligible = isStudentResumeEligible(profileQuery.data.enrollment);
  const gradeNumber =
    profileQuery.data.enrollment?.classSection?.gradeLevel?.gradeNumber;

  return (
    <main className="min-w-0 max-w-full space-y-6 overflow-x-clip p-3 sm:p-6">
      <StudentProfileOverview
        data={profileQuery.data}
        roleNames={roleNames}
        activeSection={activeSection}
        navigation={
          <WorkspaceTabsList
            aria-label="Student profile sections"
            className="max-w-full overscroll-x-contain"
          >
            <WorkspaceTabsTrigger
              active={activeSection === "overview"}
              icon={<UserRound />}
              aria-controls="student-profile-section"
              onClick={() => setActiveSection("overview")}
              className={profileTabClassName}
            >
              Overview
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger
              active={activeSection === "achievements"}
              icon={<Award />}
              aria-controls="student-profile-section"
              onClick={() => setActiveSection("achievements")}
              className={profileTabClassName}
            >
              Achievements
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger
              active={activeSection === "activity"}
              icon={<Activity />}
              aria-controls="student-profile-section"
              onClick={() => setActiveSection("activity")}
              className={profileTabClassName}
            >
              Activity
            </WorkspaceTabsTrigger>
            {skillsCapability.available ? (
              <WorkspaceTabsTrigger
                active={activeSection === "skills"}
                icon={<ListChecks />}
                aria-controls="student-profile-section"
                onClick={() => setActiveSection("skills")}
                className={profileTabClassName}
              >
                Skills
              </WorkspaceTabsTrigger>
            ) : null}
          </WorkspaceTabsList>
        }
        onRefresh={() => {
          void profileQuery.refetch();
          if (achievementCapability.available) {
            void queryClient.invalidateQueries({
              queryKey: [QUERY_KEYS.SCHOOL.ACHIEVEMENTS],
            });
          }
        }}
        isRefreshing={profileQuery.isFetching}
        resumeAction={
          resumeEligible ? (
            <StudentResumeDownloadPanel
              gradeNumber={gradeNumber}
              onDownload={() => resumeMutation.mutate()}
              isPending={resumeMutation.isPending}
              isError={resumeMutation.isError}
              isSuccess={resumeMutation.isSuccess}
              fileName={resumeMutation.data}
            />
          ) : null
        }
        editAction={
          <StudentProfileEditDialog
            profile={profileQuery.data.profile}
            disabled={isReadOnly}
            onSaved={async () => {
              await queryClient.invalidateQueries({
                queryKey: [QUERY_KEYS.SCHOOL.STUDENT_PROFILE],
              });
            }}
          />
        }
      />

      {activeSection === "achievements" ? (
        achievementCapability.available ? (
          <>
            {isReadOnly ? (
              <ReadOnlyPreviewNotice
                title="Achievement submission is disabled"
                message="The student’s profile, verified portfolio, review history, and eligible resume remain visible, but a support preview cannot submit evidence."
              />
            ) : (
              <Card>
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                      <Award className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <CardTitle>
                        <h2>Submit an achievement</h2>
                      </CardTitle>
                      <CardDescription className="mt-1 leading-5">
                        Add one evidence-backed entry for your own profile. The
                        first stored response is reused safely if a request is
                        retried.
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {achievementCategoriesQuery.isError ? (
                    <p
                      className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                      role="alert"
                    >
                      Achievement categories could not be loaded. Try refreshing
                      before submitting evidence.
                    </p>
                  ) : null}
                  {achievementCategoriesQuery.isSuccess &&
                  !achievementCategoriesQuery.data.length ? (
                    <p className="mb-4 rounded-lg border bg-slate-50 p-3 text-sm text-muted-foreground">
                      Your school has no active achievement categories. An
                      administrator must enable one before submissions can be
                      accepted.
                    </p>
                  ) : null}
                  <Form {...form}>
                    <form
                      className="space-y-4"
                      onSubmit={form.handleSubmit((values) =>
                        submissionMutation.mutate(values),
                      )}
                      onChange={() => {
                        if (
                          submissionMutation.isError ||
                          submissionMutation.isSuccess
                        ) {
                          submissionMutation.reset();
                        }
                      }}
                    >
                      <div className="grid gap-4 md:grid-cols-2">
                        <FormField
                          control={form.control}
                          name="title"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Title</FormLabel>
                              <FormControl>
                                <Input
                                  {...field}
                                  maxLength={180}
                                  placeholder="District robotics finalist"
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="categoryId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Category</FormLabel>
                              <FormControl>
                                <select
                                  {...field}
                                  disabled={
                                    achievementCategoriesQuery.isLoading
                                  }
                                  className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                  <option value="">
                                    Select a school category
                                  </option>
                                  {(achievementCategoriesQuery.data ?? []).map(
                                    (category) => (
                                      <option
                                        key={category.id}
                                        value={category.id}
                                      >
                                        {category.name} · {category.minPoints}–
                                        {category.maxPoints} points
                                      </option>
                                    ),
                                  )}
                                </select>
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem>
                            <div className="flex items-center justify-between gap-3">
                              <FormLabel>Description (optional)</FormLabel>
                              <span className="text-xs text-muted-foreground">
                                {field.value.length}/4000
                              </span>
                            </div>
                            <FormControl>
                              <textarea
                                {...field}
                                rows={4}
                                maxLength={4000}
                                className="w-full resize-y rounded-md border border-input bg-white px-3 py-2 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                placeholder="Briefly explain what you achieved."
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="evidenceAssetId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Evidence file</FormLabel>
                            <StudentMediaVaultPicker
                              value={field.value}
                              disabled={submissionMutation.isPending}
                              onChange={(item) => field.onChange(item.id)}
                            />
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {submissionMutation.isError ? (
                        <p
                          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                          role="alert"
                        >
                          {safeSubmissionError(submissionMutation.error)}
                        </p>
                      ) : null}
                      {submissionMutation.isSuccess ? (
                        <div
                          className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
                          role="status"
                        >
                          <p className="flex items-center gap-2 font-semibold">
                            <CheckCircle2
                              className="size-4"
                              aria-hidden="true"
                            />
                            Achievement stored ·{" "}
                            {
                              statusCopy[
                                submissionMutation.data.achievement
                                  .displayStatus
                              ]
                            }
                          </p>
                          <p className="mt-1 leading-5">
                            {submissionMutation.data.idempotentReplay
                              ? "Your original achievement was already stored; no duplicate was created."
                              : "Your evidence-backed achievement is now in your history."}
                          </p>
                        </div>
                      ) : null}

                      <Button
                        type="submit"
                        disabled={
                          submissionMutation.isPending ||
                          achievementCategoriesQuery.isLoading ||
                          !(achievementCategoriesQuery.data ?? []).length
                        }
                      >
                        {submissionMutation.isPending ? (
                          <LoadingSpinner spinnerColor="text-white" />
                        ) : (
                          <Send aria-hidden="true" />
                        )}
                        {submissionMutation.isPending
                          ? "Submitting..."
                          : submissionMutation.isError
                            ? "Try again safely"
                            : "Submit achievement"}
                      </Button>
                    </form>
                  </Form>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                  <div>
                    <CardTitle>
                      <h2>Submission review history</h2>
                    </CardTitle>
                    <CardDescription className="mt-1 leading-5">
                      Pending and not-verified submissions stay here. Verified
                      work appears once in the portfolio above.
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      State
                      <select
                        value={displayStatus}
                        onChange={(event) => {
                          setDisplayStatus(event.target.value);
                          setPage(1);
                        }}
                        className="h-9 rounded-md border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {ACHIEVEMENT_REVIEW_DISPLAY_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {statusCopy[status]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => achievementsQuery.refetch()}
                      disabled={achievementsQuery.isFetching}
                    >
                      <RefreshCw aria-hidden="true" />
                      {achievementsQuery.isFetching
                        ? "Refreshing..."
                        : "Refresh"}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {achievementsQuery.isLoading ? (
                  <div
                    className="flex min-h-52 items-center justify-center gap-3"
                    role="status"
                  >
                    <LoadingSpinner /> Loading achievements...
                  </div>
                ) : achievementsQuery.isError ? (
                  <div className="p-8 text-center">
                    <CircleAlert
                      className="mx-auto size-9 text-red-600"
                      aria-hidden="true"
                    />
                    <h3 className="mt-3 font-semibold">
                      Achievements unavailable
                    </h3>
                    <p
                      className="mt-2 text-sm text-muted-foreground"
                      role="alert"
                    >
                      Your achievement history could not be loaded.
                    </p>
                    <Button
                      type="button"
                      className="mt-4"
                      onClick={() => achievementsQuery.refetch()}
                    >
                      <RefreshCw aria-hidden="true" /> Retry
                    </Button>
                  </div>
                ) : achievementsQuery.data.items.length ? (
                  <>
                    <div className="grid gap-4 lg:grid-cols-2">
                      {achievementsQuery.data.items.map((achievement) => (
                        <AchievementCard
                          key={achievement.id}
                          achievement={achievement}
                          currentUserName={userName}
                        />
                      ))}
                    </div>
                    <AchievementPagination
                      pagination={achievementsQuery.data.pagination}
                      onPageChange={setPage}
                    />
                  </>
                ) : (
                  <div className="rounded-xl border border-dashed bg-slate-50 p-8 text-center">
                    <Award
                      className="mx-auto size-9 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <h3 className="mt-3 font-semibold">
                      No matching achievements
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      No submissions currently show as{" "}
                      {statusCopy[displayStatus].toLowerCase()}.
                    </p>
                    {achievementsQuery.data.pagination.hasPrevious ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-4"
                        onClick={() =>
                          setPage((value) => Math.max(1, value - 1))
                        }
                      >
                        <ChevronLeft aria-hidden="true" /> Previous page
                      </Button>
                    ) : null}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          <Card>
            <CardContent className="flex items-start gap-3 p-5">
              <ShieldCheck
                className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-semibold">
                  Achievement submission unavailable
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Your verified portfolio remains visible above. This account is
                  not permitted to submit or review pending achievement entries.
                </p>
              </div>
            </CardContent>
          </Card>
        )
      ) : null}
      {activeSection === "skills" && skillsCapability.available ? (
        <Card id="student-profile-section">
          <CardHeader>
            <CardTitle>Verified Skills Matrix</CardTitle>
            <CardDescription>
              Levels are verified by your school staff and range from 1
              (emerging) to 5 (advanced).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {skillsQuery.isLoading ? (
              <div className="flex min-h-32 items-center justify-center gap-3">
                <LoadingSpinner /> Loading skills...
              </div>
            ) : skillsQuery.isError ? (
              <div className="rounded-xl border border-dashed p-6 text-center">
                <p className="font-semibold">
                  Skills Matrix could not be loaded
                </p>
                <Button className="mt-4" onClick={() => skillsQuery.refetch()}>
                  Retry
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {(skillsQuery.data?.skills ?? []).map((skill) => (
                  <article key={skill.id} className="rounded-xl border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">{skill.name}</h3>
                        <p className="text-xs text-muted-foreground">
                          {skill.category}
                        </p>
                      </div>
                      <Badge
                        variant={skill.assessment ? "success" : "secondary"}
                      >
                        {skill.assessment
                          ? `Level ${skill.assessment.level}/5`
                          : "Not assessed"}
                      </Badge>
                    </div>
                    {skill.assessment?.evidenceNote ? (
                      <p className="mt-3 text-sm text-muted-foreground">
                        {skill.assessment.evidenceNote}
                      </p>
                    ) : null}
                    {skill.assessment?.verifiedBy ? (
                      <p className="mt-3 text-xs text-muted-foreground">
                        Verified by {skill.assessment.verifiedBy.fullName}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}
    </main>
  );
};

export default StudentProfilePage;
