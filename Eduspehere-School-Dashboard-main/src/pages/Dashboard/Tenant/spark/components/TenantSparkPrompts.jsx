/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Filter,
  Sparkles,
  BarChart3,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { routes } from "@/utils/app.constants";
import TenantErrorState from "../../components/TenantErrorState";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import { useTenantSparkPrompts } from "../hooks/useTenantSpark";
import { tenantSparkPromptFiltersSchema } from "../schemas/tenantSpark.schemas";
import {
  formatTenantSparkDateTime,
  getTenantSparkPromptFilterDefaults,
  normalizeTenantSparkPagination,
} from "../utils/tenantSpark.utils";
import TenantSparkPromptForm from "./TenantSparkPromptForm";

const TenantSparkPrompts = ({
  teacher,
  mappedClasses,
  audienceClasses,
  canAuthor,
  perClassEnabled,
  onNotice,
}) => {
  const location = useLocation();
  const [filters, setFilters] = useState(getTenantSparkPromptFilterDefaults);
  const [draft, setDraft] = useState(() => ({
    from: filters.from,
    to: filters.to,
    classSectionId: filters.classSectionId,
  }));
  const [filterError, setFilterError] = useState("");
  const query = useTenantSparkPrompts(filters, true);
  const items = useMemo(
    () => (Array.isArray(query.data?.items) ? query.data.items : []),
    [query.data?.items],
  );
  const pagination = normalizeTenantSparkPagination(
    query.data?.pagination,
    filters,
  );

  const applyFilters = () => {
    const parsed = tenantSparkPromptFiltersSchema.safeParse(draft);
    if (!parsed.success) {
      setFilterError(
        parsed.error.issues[0]?.message || "Check the date range.",
      );
      return;
    }
    setFilterError("");
    setFilters((current) => ({ ...current, ...parsed.data, page: 1 }));
  };

  return (
    <div className="space-y-4">
      {canAuthor ? (
        <TenantSparkPromptForm
          teacher={teacher}
          perClassEnabled={perClassEnabled}
          classes={audienceClasses}
          onCompleted={onNotice}
        />
      ) : teacher ? (
        <Alert>
          <Sparkles className="h-4 w-4" />
          <AlertTitle>Prompt authoring is unavailable</AlertTitle>
          <AlertDescription>
            {mappedClasses.length === 0
              ? "A current class association is required to schedule a Spark."
              : "Prompt authoring could not be enabled from the current teaching context."}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Scheduled Spark prompts</CardTitle>
            <CardDescription>
              Review the bounded date range and audience returned for this staff
              identity.
            </CardDescription>
          </div>
          <div
            className={`grid gap-3 ${teacher ? "md:grid-cols-4" : "md:grid-cols-3"}`}
          >
            <div className="space-y-1">
              <label
                htmlFor="spark-prompt-from"
                className="text-sm font-medium"
              >
                From
              </label>
              <Input
                id="spark-prompt-from"
                type="date"
                value={draft.from}
                disabled={query.isFetching}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    from: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="spark-prompt-to" className="text-sm font-medium">
                To
              </label>
              <Input
                id="spark-prompt-to"
                type="date"
                value={draft.to}
                disabled={query.isFetching}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    to: event.target.value,
                  }))
                }
              />
            </div>
            {teacher ? (
              <div className="space-y-1">
                <label
                  htmlFor="spark-prompt-class"
                  className="text-sm font-medium"
                >
                  Mapped class
                </label>
                <Select
                  value={draft.classSectionId || "ALL"}
                  disabled={query.isFetching}
                  onValueChange={(value) =>
                    setDraft((current) => ({
                      ...current,
                      classSectionId: value === "ALL" ? "" : value,
                    }))
                  }
                >
                  <SelectTrigger id="spark-prompt-class">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All mapped audiences</SelectItem>
                    {mappedClasses.map((classSection) => (
                      <SelectItem key={classSection.id} value={classSection.id}>
                        {getTenantTeachingClassLabel(classSection)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="flex items-end">
              <Button
                type="button"
                variant="outline"
                className="w-full gap-2"
                disabled={query.isFetching}
                onClick={applyFilters}
              >
                <Filter className="h-4 w-4" /> Apply range
              </Button>
            </div>
          </div>
          {filterError ? (
            <p className="text-sm text-destructive">{filterError}</p>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-4">
          {query.isLoading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="h-40 animate-pulse rounded-lg bg-muted"
                />
              ))}
            </div>
          ) : null}
          {query.isError ? (
            <TenantErrorState
              error={query.error}
              onRetry={query.refetch}
              title="Spark prompts could not be loaded"
            />
          ) : null}
          {!query.isLoading && !query.isError && !items.length ? (
            <div className="rounded-lg border border-dashed p-10 text-center">
              <CalendarDays className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
              <p className="font-medium">No prompts match this date range</p>
              <p className="text-sm text-muted-foreground">
                Change the bounded range or schedule the next eligible prompt.
              </p>
            </div>
          ) : null}
          {!query.isLoading && !query.isError ? (
            <div className="space-y-3">
              {items.map((prompt) => (
                <article
                  key={prompt.id}
                  className="space-y-3 rounded-lg border p-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-semibold">{prompt.promptText}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {prompt.audience.scope === "GLOBAL"
                          ? "Entire school"
                          : prompt.audience.classes
                              .map((item) => item.displayName)
                              .join(", ") ||
                            `${prompt.audience.classSectionIds.length} selected classes`}{" "}
                        · {prompt.type} · {prompt.promptDate}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline">{prompt.availability}</Badge>
                      <Badge variant="secondary">{prompt.status}</Badge>
                    </div>
                  </div>
                  <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
                    <p>Opens {formatTenantSparkDateTime(prompt.launchAt)}</p>
                    <p>Closes {formatTenantSparkDateTime(prompt.deadlineAt)}</p>
                    <p>{prompt.responseCount} submitted responses</p>
                    <p>
                      Scheduled by{" "}
                      <ActorIdentityLink actor={prompt.creator} tenantScoped>
                        {prompt.creator?.fullName || "School staff"}
                      </ActorIdentityLink>
                    </p>
                  </div>
                  <div className="flex justify-end border-t pt-3">
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="gap-2"
                    >
                      <Link
                        to={routes.TENANT.routes.sparkActivity.getPath(
                          prompt.id,
                        )}
                        state={{
                          returnTo: `${location.pathname}${location.search}`,
                        }}
                      >
                        <BarChart3 className="h-4 w-4" /> View activity
                      </Link>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          ) : null}
          <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages} ·{" "}
              {pagination.total} prompt
              {pagination.total === 1 ? "" : "s"}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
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
                size="sm"
                variant="outline"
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
        </CardContent>
      </Card>
    </div>
  );
};

export default TenantSparkPrompts;
