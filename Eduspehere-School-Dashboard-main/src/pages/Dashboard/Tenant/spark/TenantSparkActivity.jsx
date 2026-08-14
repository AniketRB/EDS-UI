import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/app.constants";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, ChevronRight, MessageSquareText } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import ActorIdentityLink from "../components/ActorIdentityLink";
import TenantBackButton from "../components/TenantBackButton";
import { useTenantSparkPromptActivity } from "./hooks/useTenantSpark";
import {
  formatTenantSparkDateTime,
  tenantSparkStatusLabels,
} from "./utils/tenantSpark.utils";

const defaultFilters = () => ({
  page: 1,
  limit: 20,
  status: "ALL",
  classSectionId: "",
});

const statusSummaries = [
  ["Awaiting Class Teacher review", "PENDING"],
  ["Included for weekly selection", "APPROVED"],
  ["Held from selection", "SKIPPED"],
  ["Selected for Wall", "SELECTED_FOR_WALL"],
  ["Archived", "ARCHIVED"],
];

const TenantSparkActivity = () => {
  const { promptId } = useParams();
  const [filters, setFilters] = useState(defaultFilters);
  const query = useTenantSparkPromptActivity(promptId, filters);
  const activity = query.data;

  useEffect(() => {
    setFilters(defaultFilters());
  }, [promptId]);

  const updateFilter = (key, value) =>
    setFilters((current) => ({ ...current, page: 1, [key]: value }));

  return (
    <div className="space-y-5">
      <div>
        <TenantBackButton fallbackPath={routes.TENANT.routes.spark.path} />
        <p className="mt-3 text-sm font-medium text-primary">
          Completed activity
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Spark activity
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Participation and submitted responses from the classes you may access.
        </p>
      </div>
      {query.isLoading ? (
        <div className="h-72 animate-pulse rounded-lg bg-muted" />
      ) : null}
      {query.isError ? (
        <TenantErrorState
          error={query.error}
          onRetry={query.refetch}
          title="Spark activity could not be loaded"
        />
      ) : null}
      {activity ? (
        <div className="space-y-5">
          <div className="rounded-lg border p-4">
            <p className="font-semibold">{activity.prompt.promptText}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {activity.prompt.type} · {activity.prompt.promptDate}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Eligible", activity.summary.eligible],
              ["Responded", activity.summary.responded],
              ["Not responded", activity.summary.notResponded],
              ["Response rate", `${activity.summary.responseRate}%`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border p-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>

          <div>
            <div className="mb-2 flex justify-between text-sm">
              <span>Participation</span>
              <span>{activity.summary.responseRate}%</span>
            </div>
            <Progress value={activity.summary.responseRate} />
          </div>

          <section aria-labelledby="spark-review-summary">
            <h3 id="spark-review-summary" className="font-semibold">
              Review outcomes
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Awaiting review means the response was submitted but its Class
              Teacher has not made a moderation decision yet.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {statusSummaries.map(([label, status]) => (
                <Badge key={status} variant="secondary">
                  {label}: {Number(activity.summary.statuses[status] ?? 0)}
                </Badge>
              ))}
            </div>
          </section>

          {activity.optionDistribution.length ? (
            <section className="space-y-3" aria-labelledby="spark-options">
              <h3 id="spark-options" className="font-semibold">
                Option distribution
              </h3>
              {activity.optionDistribution.map((option) => (
                <div key={option.id} className="rounded-lg border p-3">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      {option.imageUrl ? (
                        <img
                          src={option.imageUrl}
                          alt=""
                          className="h-8 w-8 shrink-0 rounded object-cover"
                        />
                      ) : null}
                      <span className="break-words">
                        {option.text || "Image option"}
                      </span>
                    </span>
                    <span className="shrink-0">
                      {option.count} · {option.percentage}%
                    </span>
                  </div>
                  <Progress className="mt-2" value={option.percentage} />
                </div>
              ))}
            </section>
          ) : null}

          <section className="space-y-3" aria-labelledby="spark-respondents">
            <div>
              <h3 id="spark-respondents" className="font-semibold">
                Submitted responses ({activity.pagination.total})
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Showing a maximum of {activity.pagination.limit} responses per
                page. Summary figures above cover your full visible audience.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="spark-activity-status"
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Review state
                </label>
                <Select
                  value={filters.status}
                  onValueChange={(value) => updateFilter("status", value)}
                >
                  <SelectTrigger id="spark-activity-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All responses</SelectItem>
                    {statusSummaries.map(([label, status]) => (
                      <SelectItem key={status} value={status}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {activity.scope.classes.length > 1 ? (
                <div>
                  <label
                    htmlFor="spark-activity-class"
                    className="mb-1.5 block text-xs font-medium text-muted-foreground"
                  >
                    Class
                  </label>
                  <Select
                    value={filters.classSectionId || "ALL"}
                    onValueChange={(value) =>
                      updateFilter(
                        "classSectionId",
                        value === "ALL" ? "" : value,
                      )
                    }
                  >
                    <SelectTrigger id="spark-activity-class">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All visible classes</SelectItem>
                      {activity.scope.classes.map((classSection) => (
                        <SelectItem
                          key={classSection.id}
                          value={classSection.id}
                        >
                          {classSection.displayName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
            </div>

            {!activity.respondents.length ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No submitted responses match these filters.
              </p>
            ) : (
              <div className="space-y-3">
                {activity.respondents.map((respondent) => (
                  <article
                    key={respondent.id}
                    className="rounded-xl border p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-medium">
                          <ActorIdentityLink
                            actor={respondent.student}
                            tenantScoped
                            relationshipScoped={
                              activity.scope.visibility === "ASSOCIATED_CLASSES"
                            }
                          />
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {respondent.classSection?.displayName || "Class"} ·{" "}
                          {respondent.admissionNo || "No admission number"} ·{" "}
                          {formatTenantSparkDateTime(respondent.submittedAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Badge variant="outline">
                          {tenantSparkStatusLabels[respondent.status] ||
                            "Review state unavailable"}
                        </Badge>
                        {respondent.selectedForWall ? (
                          <Badge>Wall selection</Badge>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-4 rounded-lg bg-muted/45 p-3">
                      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <MessageSquareText
                          className="h-4 w-4"
                          aria-hidden="true"
                        />
                        Student response
                      </p>
                      {respondent.response.selectedOption?.imageUrl ? (
                        <img
                          src={respondent.response.selectedOption.imageUrl}
                          alt={
                            respondent.response.selectedOption.text ||
                            "Selected image option"
                          }
                          className="mt-3 max-h-48 w-auto rounded-lg border object-contain"
                        />
                      ) : null}
                      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">
                        {respondent.response.selectedOption?.text ||
                          respondent.response.text ||
                          "Response unavailable"}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
              <p className="text-sm text-muted-foreground">
                Page {activity.pagination.page} of{" "}
                {activity.pagination.totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={
                    query.isFetching || !activity.pagination.hasPrevious
                  }
                  onClick={() =>
                    setFilters((current) => ({
                      ...current,
                      page: current.page - 1,
                    }))
                  }
                >
                  <ChevronLeft aria-hidden="true" /> Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={query.isFetching || !activity.pagination.hasNext}
                  onClick={() =>
                    setFilters((current) => ({
                      ...current,
                      page: current.page + 1,
                    }))
                  }
                >
                  Next <ChevronRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
};

export default TenantSparkActivity;
