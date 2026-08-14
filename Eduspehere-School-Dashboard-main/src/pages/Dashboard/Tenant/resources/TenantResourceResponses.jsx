import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/app.constants";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  MessageSquareText,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useParams } from "react-router-dom";
import TenantBackButton from "../components/TenantBackButton";
import {
  useReviewTenantHomework,
  useTenantHomeworkSubmissions,
} from "./hooks/useTenantResources";
import { tenantHomeworkReviewSchema } from "./schemas/tenantResources.schemas";
import {
  buildTenantHomeworkReviewPayload,
  formatTenantResourceDate,
  getTenantHomeworkStatusVariant,
  getTenantResourcesErrorMessage,
  getTenantSafeExternalUrl,
  normalizeTenantResourcePagination,
  tenantHomeworkStatusLabels,
} from "./utils/tenantResources.utils";

const DEFAULT_FILTERS = { page: 1, limit: 20, status: "ALL" };

const TenantHomeworkTracker = () => {
  const { resourceId } = useParams();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [reviewing, setReviewing] = useState(null);
  const [reviewNotice, setReviewNotice] = useState("");
  const query = useTenantHomeworkSubmissions(resourceId, filters, true);
  const resource = query.data?.resource;
  const mutation = useReviewTenantHomework();
  const resetMutation = mutation.reset;
  const form = useForm({
    resolver: zodResolver(tenantHomeworkReviewSchema),
    defaultValues: { feedback: "" },
  });
  const items = useMemo(
    () => (Array.isArray(query.data?.items) ? query.data.items : []),
    [query.data?.items],
  );
  const pagination = normalizeTenantResourcePagination(
    query.data?.pagination,
    filters,
  );
  const pollResults = Array.isArray(query.data?.pollResults)
    ? query.data.pollResults
    : [];

  useEffect(() => {
    form.reset({ feedback: reviewing?.submission?.feedback || "" });
    resetMutation();
  }, [form, resetMutation, reviewing]);

  useEffect(() => {
    setFilters(DEFAULT_FILTERS);
    setReviewing(null);
    setReviewNotice("");
  }, [resourceId]);

  const submitReview = async (values) => {
    try {
      await mutation.mutateAsync({
        resourceId,
        submissionId: reviewing.submission.id,
        payload: buildTenantHomeworkReviewPayload(values),
      });
      setReviewNotice(
        `${reviewing.student.user?.fullName || "Student"} is now marked reviewed.`,
      );
      setReviewing(null);
      form.reset({ feedback: "" });
    } catch {
      // Keep feedback available while the teacher retries.
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <TenantBackButton fallbackPath={routes.TENANT.routes.resources.path} />
        <p className="mt-3 text-sm font-medium text-primary">
          Response activity
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Learning activity response tracker
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {resource?.title || "Learning activity"} · Students come only from the
          snapshotted audience. Pending rows have no submission text.
        </p>
      </div>

      {reviewNotice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-950">
          <CheckCircle2 className="h-4 w-4" />
          <AlertTitle>Review saved</AlertTitle>
          <AlertDescription>{reviewNotice}</AlertDescription>
        </Alert>
      ) : null}

      {pollResults.length ? (
        <section
          className="rounded-lg border bg-muted/25 p-4"
          aria-labelledby="poll-results-title"
        >
          <h3 id="poll-results-title" className="font-semibold">
            Poll results
          </h3>
          <div className="mt-3 space-y-3">
            {pollResults.map((option) => (
              <div key={option.id}>
                <div className="flex justify-between gap-3 text-sm">
                  <span>{option.label}</span>
                  <span className="font-medium">
                    {option.count} · {option.percentage}%
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(100, option.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium">Submission state</p>
          <Select
            value={filters.status}
            disabled={query.isFetching}
            onValueChange={(status) =>
              setFilters((current) => ({ ...current, page: 1, status }))
            }
          >
            <SelectTrigger className="w-full sm:w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All audience members</SelectItem>
              {Object.entries(tenantHomeworkStatusLabels).map(
                ([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </div>
        <Badge variant="outline">
          {pagination.total} matching student
          {pagination.total === 1 ? "" : "s"}
        </Badge>
      </div>

      {query.isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-lg bg-muted"
            />
          ))}
        </div>
      ) : null}
      {query.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Submission tracker unavailable</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{getTenantResourcesErrorMessage(query.error)}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => query.refetch()}
            >
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {!query.isLoading && !query.isError && !items.length ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No audience member matches this submission state.
        </div>
      ) : null}

      {!query.isLoading && !query.isError ? (
        <div className="space-y-3">
          {items.map((item) => (
            <article
              key={item.student.userId}
              className="rounded-lg border p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-medium">
                    {item.student.user?.fullName || "Unknown student"}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {[item.student.rollNo, item.student.admissionNo]
                      .filter(Boolean)
                      .join(" · ") || "No student identifier"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={getTenantHomeworkStatusVariant(item.status)}>
                    {tenantHomeworkStatusLabels[item.status] || item.status}
                  </Badge>
                  {item.submission ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-2"
                      onClick={() => {
                        setReviewNotice("");
                        setReviewing(item);
                      }}
                    >
                      <MessageSquareText className="h-4 w-4" />
                      {item.status === "REVIEWED" ? "Update review" : "Review"}
                    </Button>
                  ) : null}
                </div>
              </div>
              {item.submission ? (
                <div className="mt-3 space-y-2 rounded-md bg-muted/35 p-3 text-sm">
                  <p className="whitespace-pre-wrap">
                    {item.submission.pollOptionId
                      ? pollResults.find(
                          (option) =>
                            option.id === item.submission.pollOptionId,
                        )?.label || "Poll option"
                      : item.submission.response || "No written response."}
                  </p>
                  {getTenantSafeExternalUrl(item.submission.attachmentUrl) ? (
                    <a
                      href={getTenantSafeExternalUrl(
                        item.submission.attachmentUrl,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
                    >
                      Open submitted attachment{" "}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    Submitted{" "}
                    {formatTenantResourceDate(item.submission.submittedAt)}
                    {item.submission.reviewedAt
                      ? ` · Reviewed ${formatTenantResourceDate(item.submission.reviewedAt)}`
                      : ""}
                  </p>
                  {item.submission.feedback ? (
                    <p className="border-t pt-2">
                      <span className="font-medium">Feedback:</span>{" "}
                      {item.submission.feedback}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  No learning activity response has been recorded.
                </p>
              )}
            </article>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm text-muted-foreground">
          Page {pagination.page} of {pagination.totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={query.isFetching || !pagination.hasPrevious}
            onClick={() =>
              setFilters((current) => ({
                ...current,
                page: Math.max(1, current.page - 1),
              }))
            }
          >
            <ChevronLeft className="mr-1 h-4 w-4" /> Previous
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={query.isFetching || !pagination.hasNext}
            onClick={() =>
              setFilters((current) => ({
                ...current,
                page: current.page + 1,
              }))
            }
          >
            Next <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </div>

      {reviewing ? (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
          <div className="mb-3">
            <h3 className="font-semibold">
              Review {reviewing.student.user?.fullName || "submission"}
            </h3>
            <p className="text-sm text-muted-foreground">
              Saving marks this single submission reviewed. Feedback is optional
              and can be updated later.
            </p>
          </div>
          {mutation.isError ? (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Review was not saved</AlertTitle>
              <AlertDescription>
                {getTenantResourcesErrorMessage(mutation.error)}
              </AlertDescription>
            </Alert>
          ) : null}
          <Form {...form}>
            <form
              className="space-y-3"
              noValidate
              onSubmit={form.handleSubmit(submitReview)}
            >
              <FormField
                control={form.control}
                name="feedback"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Teacher feedback (optional)</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={4}
                        maxLength={4000}
                        disabled={mutation.isPending}
                      />
                    </FormControl>
                    <FormDescription>Up to 4,000 characters.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={mutation.isPending}
                  onClick={() => setReviewing(null)}
                >
                  Cancel review
                </Button>
                <Button
                  type="submit"
                  className="gap-2"
                  disabled={mutation.isPending}
                >
                  {mutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {mutation.isPending ? "Saving..." : "Mark reviewed"}
                </Button>
              </div>
            </form>
          </Form>
        </div>
      ) : null}
    </div>
  );
};

export default TenantHomeworkTracker;
