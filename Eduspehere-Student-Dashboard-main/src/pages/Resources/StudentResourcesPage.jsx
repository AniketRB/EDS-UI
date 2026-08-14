import {
  acknowledgeStudentResource,
  getStudentResources,
  submitStudentHomework,
} from "@/api/resource.api";
import FeatureUnavailable from "@/components/common/FeatureUnavailable";
import ReadOnlyPreviewNotice from "@/components/common/ReadOnlyPreviewNotice";
import ResponseExperienceFeedback from "@/components/feedback/ResponseExperienceFeedback";
import StudentMediaVaultPicker from "@/components/media/StudentMediaVaultPicker";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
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
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { useViewingAs } from "@/hooks/useViewingAs";
import {
  buildHomeworkSubmissionBody,
  homeworkSubmissionSchema,
} from "@/schemas/resource.schemas";
import { QUERY_KEYS } from "@/utils/api.constants";
import {
  RESOURCE_STATES,
  RESOURCE_TYPES,
  RESPONSE_ACTIVITY_TYPES,
} from "@/utils/resources";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  ExternalLink,
  File,
  FileText,
  Link as LinkIcon,
  NotebookPen,
  PlaySquare,
  Send,
} from "lucide-react";
import PropTypes from "prop-types";
import { useState } from "react";
import { useForm } from "react-hook-form";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const typeLabels = {
  ALL: "All types",
  REFLECTION: "Reflections",
  OPINION: "Opinions",
  OBSERVATION: "Observations",
  POLL: "Polls",
  SURVEY: "Surveys",
  HOMEWORK: "Assignments",
  NOTE: "Learning notes",
  LINK: "Link activities",
  VIDEO: "Video activities",
  FILE: "File activities",
};

const typeIcons = {
  NOTE: FileText,
  HOMEWORK: NotebookPen,
  LINK: LinkIcon,
  VIDEO: PlaySquare,
  FILE: File,
  REFLECTION: BookOpen,
  OPINION: FileText,
  OBSERVATION: NotebookPen,
  POLL: CheckCircle2,
  SURVEY: FileText,
};

const statusCopy = {
  PENDING: "Pending",
  ACKNOWLEDGED: "Acknowledged",
  SUBMITTED: "Submitted",
  LATE: "Submitted late",
  REVIEWED: "Reviewed",
};

const statusVariant = {
  PENDING: "warning",
  ACKNOWLEDGED: "success",
  SUBMITTED: "success",
  LATE: "destructive",
  REVIEWED: "secondary",
};

const errorMessage = (error, fallback) =>
  error?.message || error?.errors?.[0]?.message || fallback;

const HomeworkSubmissionForm = ({ resource }) => {
  const queryClient = useQueryClient();
  const form = useForm({
    resolver: zodResolver(homeworkSubmissionSchema),
    defaultValues: { response: "", attachmentAssetId: "", pollOptionId: "" },
  });
  const submissionMutation = useMutation({
    mutationFn: (values) =>
      submitStudentHomework({
        resourceId: resource.id,
        body: buildHomeworkSubmissionBody(values),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.SCHOOL.RESOURCES],
      });
    },
  });

  if (submissionMutation.isSuccess) {
    const { submission, idempotentReplay } = submissionMutation.data;
    return (
      <div
        className="rounded-xl border border-green-200 bg-green-50 p-4"
        role="status"
      >
        <div className="flex items-center gap-2 font-semibold text-green-950">
          <CheckCircle2 className="size-4" aria-hidden="true" />
          {statusCopy[submission.status]}
        </div>
        <p className="mt-1 text-sm leading-6 text-green-900">
          {idempotentReplay
            ? "Your original submission was already stored and remains unchanged."
            : "Your learning activity response was stored successfully."}
        </p>
        <div className="mt-4">
          <ResponseExperienceFeedback
            targetType="LEARNING_ACTIVITY"
            targetId={submission.id}
          />
        </div>
      </div>
    );
  }

  return (
    <Form {...form}>
      <form
        className="mt-4 space-y-4 rounded-xl border bg-slate-50 p-4"
        onSubmit={form.handleSubmit((values) =>
          submissionMutation.mutate(values),
        )}
      >
        <div>
          <h3 className="font-semibold text-slate-950">Submit your response</h3>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Write a response, choose a reusable Media Vault attachment, or
            include both. The first stored submission is final.
          </p>
        </div>
        {resource.type === "POLL" ? (
          <FormField
            control={form.control}
            name="pollOptionId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Choose one option</FormLabel>
                <div className="space-y-2">
                  {resource.pollOptions.map((option) => (
                    <label
                      key={option.id}
                      className="flex cursor-pointer items-center gap-3 rounded-lg border bg-white p-3 text-sm"
                    >
                      <input
                        type="radio"
                        name={field.name}
                        value={option.id}
                        checked={field.value === option.id}
                        onChange={() => field.onChange(option.id)}
                        className="size-4 accent-primary"
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        ) : (
          <FormField
            control={form.control}
            name="response"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center justify-between gap-3">
                  <FormLabel>Response</FormLabel>
                  <span className="text-xs text-muted-foreground">
                    {field.value.length}/10000
                  </span>
                </div>
                <FormControl>
                  <textarea
                    {...field}
                    rows={5}
                    maxLength={10000}
                    className="w-full resize-y rounded-md border border-input bg-white px-3 py-2 text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    placeholder="Write your answer or explanation..."
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
        {resource.type !== "POLL" ? (
          <FormField
            control={form.control}
            name="attachmentAssetId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Submission attachment</FormLabel>
                <StudentMediaVaultPicker
                  value={field.value}
                  disabled={submissionMutation.isPending}
                  onChange={(item) => field.onChange(item.id)}
                />
                <FormMessage />
              </FormItem>
            )}
          />
        ) : null}
        {submissionMutation.isError ? (
          <p
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            role="alert"
          >
            {errorMessage(
              submissionMutation.error,
              "Your response could not be submitted",
            )}
          </p>
        ) : null}
        <Button type="submit" disabled={submissionMutation.isPending}>
          {submissionMutation.isPending ? (
            <LoadingSpinner spinnerColor="text-white" />
          ) : (
            <Send />
          )}
          {submissionMutation.isPending ? "Submitting..." : "Submit once"}
        </Button>
      </form>
    </Form>
  );
};

HomeworkSubmissionForm.propTypes = {
  resource: PropTypes.shape({
    id: PropTypes.string.isRequired,
    type: PropTypes.string.isRequired,
    pollOptions: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string.isRequired,
        label: PropTypes.string.isRequired,
      }),
    ).isRequired,
  }).isRequired,
};

const StoredSubmission = ({ submission, pollOptions }) => (
  <div className="mt-4 space-y-4 rounded-xl border bg-slate-50 p-4">
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Your submission</h3>
        <Badge variant={statusVariant[submission.status]}>
          {statusCopy[submission.status]}
        </Badge>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Submitted {dateFormatter.format(new Date(submission.submittedAt))}
      </p>
      {submission.response ? (
        <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">
          {submission.response}
        </p>
      ) : null}
      {submission.pollOptionId ? (
        <p className="mt-3 rounded-lg border bg-white p-3 text-sm font-medium text-slate-800">
          {pollOptions.find((option) => option.id === submission.pollOptionId)
            ?.label || "Selected poll option"}
        </p>
      ) : null}
      {submission.attachmentUrl ? (
        <a
          href={submission.attachmentUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
        >
          Open my submission link{" "}
          <ExternalLink className="size-3" aria-hidden="true" />
        </a>
      ) : null}
      {submission.status === "REVIEWED" ? (
        <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3">
          <p className="text-sm font-semibold text-blue-950">Teacher review</p>
          <p className="mt-1 text-sm leading-6 text-blue-900">
            {submission.feedback || "Reviewed without written feedback."}
          </p>
        </div>
      ) : null}
    </div>
    <ResponseExperienceFeedback
      targetType="LEARNING_ACTIVITY"
      targetId={submission.id}
      compact
    />
  </div>
);

StoredSubmission.propTypes = {
  submission: PropTypes.shape({
    id: PropTypes.string.isRequired,
    status: PropTypes.oneOf(["SUBMITTED", "LATE", "REVIEWED"]).isRequired,
    submittedAt: PropTypes.string.isRequired,
    response: PropTypes.string,
    pollOptionId: PropTypes.string,
    attachmentUrl: PropTypes.string,
    feedback: PropTypes.string,
  }).isRequired,
  pollOptions: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
    }),
  ).isRequired,
};

const ResourceCard = ({ resource, readOnly }) => {
  const queryClient = useQueryClient();
  const Icon = typeIcons[resource.type];
  const acceptsResponse = RESPONSE_ACTIVITY_TYPES.includes(resource.type);
  const acknowledgementMutation = useMutation({
    mutationFn: () => acknowledgeStudentResource(resource.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.SCHOOL.RESOURCES],
      });
    },
  });
  const state = acknowledgementMutation.isSuccess
    ? "ACKNOWLEDGED"
    : resource.completionState;
  const deadlinePassed =
    resource.deadline && new Date(resource.deadline) < new Date();

  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader className="border-b bg-slate-50/70">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{typeLabels[resource.type]}</Badge>
                <Badge variant={statusVariant[state]}>
                  {statusCopy[state]}
                </Badge>
                {resource.archived ? (
                  <Badge variant="secondary">Archived</Badge>
                ) : null}
              </div>
              <CardTitle className="mt-3 leading-6">{resource.title}</CardTitle>
              <CardDescription className="mt-2">
                {resource.creatorName}
                {resource.classSubject
                  ? ` · ${resource.classSubject.subject.name}`
                  : ""}
                {resource.classSection
                  ? ` · ${resource.classSection.displayName}`
                  : ""}
              </CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col pt-6">
        {resource.body ? (
          <p className="whitespace-pre-line text-sm leading-6 text-slate-700">
            {resource.body}
          </p>
        ) : null}
        {resource.attachmentUrl ? (
          <a
            href={resource.attachmentUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            Open attachment{" "}
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        ) : null}
        {resource.deadline ? (
          <div className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
            <CalendarClock
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              Deadline {dateFormatter.format(new Date(resource.deadline))}
              {deadlinePassed && !resource.submission ? " · past due" : ""}
            </span>
          </div>
        ) : null}

        {acceptsResponse ? (
          resource.submission ? (
            <StoredSubmission
              submission={resource.submission}
              pollOptions={resource.pollOptions}
            />
          ) : resource.archived ? (
            <p className="mt-4 rounded-lg border bg-slate-50 p-3 text-sm text-muted-foreground">
              This archived learning activity has no stored response and is now
              read-only.
            </p>
          ) : readOnly ? (
            <ReadOnlyPreviewNotice
              className="mt-4"
              title="Response submission is disabled"
              message="The learning activity and any stored response remain visible, but support preview cannot submit for the student."
            />
          ) : (
            <HomeworkSubmissionForm resource={resource} />
          )
        ) : state === "ACKNOWLEDGED" ? (
          <p
            className="mt-4 flex items-center gap-2 text-sm font-medium text-green-700"
            role="status"
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            {acknowledgementMutation.data?.idempotentReplay
              ? "This learning activity was already acknowledged."
              : "Learning activity acknowledged."}
          </p>
        ) : readOnly ? (
          <ReadOnlyPreviewNotice
            className="mt-4"
            title="Acknowledgement is disabled"
            message="This learning activity remains visible without changing the student’s acknowledgement state."
          />
        ) : (
          <div className="mt-auto pt-5">
            {acknowledgementMutation.isError ? (
              <p className="mb-3 text-sm text-red-700" role="alert">
                {errorMessage(
                  acknowledgementMutation.error,
                  "Acknowledgement could not be saved",
                )}
              </p>
            ) : null}
            <Button
              type="button"
              onClick={() => acknowledgementMutation.mutate()}
              disabled={acknowledgementMutation.isPending}
            >
              {acknowledgementMutation.isPending ? (
                <LoadingSpinner spinnerColor="text-white" />
              ) : (
                <CheckCircle2 />
              )}
              {acknowledgementMutation.isPending ? "Saving..." : "Acknowledge"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

ResourceCard.propTypes = {
  resource: PropTypes.shape({
    id: PropTypes.string.isRequired,
    type: PropTypes.oneOf(RESOURCE_TYPES).isRequired,
    title: PropTypes.string.isRequired,
    creatorName: PropTypes.string.isRequired,
    body: PropTypes.string,
    attachmentUrl: PropTypes.string,
    deadline: PropTypes.string,
    archived: PropTypes.bool.isRequired,
    completionState: PropTypes.string.isRequired,
    submission: PropTypes.object,
    pollOptions: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string.isRequired,
        label: PropTypes.string.isRequired,
      }),
    ).isRequired,
    classSection: PropTypes.object,
    classSubject: PropTypes.object,
  }).isRequired,
  readOnly: PropTypes.bool.isRequired,
};

const StudentResourcesPage = () => {
  const { context, capability } = useSchoolContext();
  const { isReadOnly } = useViewingAs();
  const resourceCapability = capability("resources");
  const [state, setState] = useState("ACTIVE");
  const [type, setType] = useState("ALL");
  const [page, setPage] = useState(1);

  const resourcesQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.RESOURCES, state, type, page],
    queryFn: () => getStudentResources({ state, type, page }),
    enabled: resourceCapability.available,
    retry: false,
  });

  if (!resourceCapability.available) {
    return (
      <FeatureUnavailable
        capabilityKey="resources"
        title="Learning activities"
      />
    );
  }

  const data = resourcesQuery.data;
  return (
    <main className="space-y-6 p-4 sm:p-6">
      <section className="feature-heading feature-heading--resources">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-200 text-emerald-800">
            <BookOpen aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-800">
              {context.school.name}
            </p>
            <h1 className="mt-1 text-3xl font-semibold text-gray-950">
              Learning activities
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Complete assigned reflections, opinions, observations, polls,
              surveys, and other class activities. Responses and
              acknowledgements are stored once and remain available in the
              archive.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-3 rounded-xl border bg-white p-4 md:grid-cols-[1fr_auto]">
        <nav aria-label="Resource archive state" className="flex gap-2">
          {RESOURCE_STATES.map((value) => (
            <Button
              key={value}
              type="button"
              variant={state === value ? "default" : "outline"}
              aria-pressed={state === value}
              onClick={() => {
                setState(value);
                setPage(1);
              }}
              className="flex-1 sm:flex-none"
            >
              {value === "ACTIVE" ? "Active" : "Archived"}
            </Button>
          ))}
        </nav>
        <label className="flex items-center gap-2 text-sm font-medium">
          Type
          <select
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              setPage(1);
            }}
            className="h-9 rounded-md border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {["ALL", ...RESOURCE_TYPES].map((value) => (
              <option key={value} value={value}>
                {typeLabels[value]}
              </option>
            ))}
          </select>
        </label>
      </section>

      {resourcesQuery.isLoading ? (
        <div
          className="flex min-h-64 items-center justify-center gap-3"
          role="status"
        >
          <LoadingSpinner /> Loading assigned learning activities...
        </div>
      ) : resourcesQuery.isError ? (
        <Card>
          <CardContent className="p-10 text-center">
            <CircleAlert
              className="mx-auto size-9 text-red-600"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-lg font-semibold">
              Learning activities unavailable
            </h2>
            <p className="mt-2 text-sm text-muted-foreground" role="alert">
              {errorMessage(
                resourcesQuery.error,
                "Learning activities could not be loaded",
              )}
            </p>
            <Button
              type="button"
              className="mt-5"
              onClick={() => resourcesQuery.refetch()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : data.items.length ? (
        <>
          <section
            className="grid gap-5 xl:grid-cols-2"
            aria-label="Assigned learning activities"
          >
            {data.items.map((resource) => (
              <ResourceCard
                key={resource.id}
                resource={resource}
                readOnly={isReadOnly}
              />
            ))}
          </section>
          <nav
            aria-label="Resource pages"
            className="flex items-center justify-between gap-4 rounded-xl border bg-white p-4"
          >
            <Button
              type="button"
              variant="outline"
              disabled={!data.pagination.hasPrevious}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              <ChevronLeft /> Previous
            </Button>
            <p className="text-sm text-muted-foreground">
              Page {data.pagination.page} of {data.pagination.totalPages}
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={!data.pagination.hasNext}
              onClick={() => setPage((value) => value + 1)}
            >
              Next <ChevronRight />
            </Button>
          </nav>
        </>
      ) : (
        <Card>
          <CardContent className="p-10 text-center">
            <BookOpen
              className="mx-auto size-9 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-lg font-semibold">
              No matching learning activities
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {state === "ACTIVE"
                ? "You are caught up. Newly assigned activities will appear here."
                : "No archived learning activities match this type."}
            </p>
            {data.pagination.hasPrevious ? (
              <Button
                type="button"
                variant="outline"
                className="mt-5"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                <ChevronLeft /> Previous page
              </Button>
            ) : null}
          </CardContent>
        </Card>
      )}
    </main>
  );
};

export default StudentResourcesPage;
