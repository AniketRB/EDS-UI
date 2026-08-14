/* eslint-disable react/prop-types */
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Star,
  StepForward,
} from "lucide-react";
import { useMemo, useState } from "react";
import TenantErrorState from "../../components/TenantErrorState";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import { useTenantSparkModeration } from "../hooks/useTenantSpark";
import {
  formatTenantSparkDateTime,
  getTenantSparkModerationFilterDefaults,
  normalizeTenantSparkPagination,
  tenantSparkActionLabels,
  tenantSparkStatusLabels,
} from "../utils/tenantSpark.utils";
import TenantSparkModerationDialog from "./TenantSparkModerationDialog";

const actionIcon = {
  NOMINATE: Star,
  APPROVE: CheckCircle2,
  SKIP: StepForward,
};

const TenantSparkModeration = ({ classes, onNotice }) => {
  const [filters, setFilters] = useState(
    getTenantSparkModerationFilterDefaults,
  );
  const [pendingAction, setPendingAction] = useState(null);
  const query = useTenantSparkModeration(filters, true);
  const classIds = useMemo(
    () => new Set(classes.map((classSection) => classSection.id)),
    [classes],
  );
  const items = useMemo(
    () =>
      (Array.isArray(query.data?.items) ? query.data.items : []).filter(
        (response) => classIds.has(response.classSection?.id),
      ),
    [classIds, query.data?.items],
  );
  const pagination = normalizeTenantSparkPagination(
    query.data?.pagination,
    filters,
  );

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div>
          <CardTitle>Mapped-class response review</CardTitle>
          <CardDescription>
            The server supplies each response&apos;s allowed actions. Subject
            Teachers may nominate; current Class Teachers may nominate, include,
            or hold.
          </CardDescription>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="spark-moderation-status"
              className="text-sm font-medium"
            >
              Review state
            </label>
            <Select
              value={filters.status}
              disabled={query.isFetching}
              onValueChange={(status) =>
                setFilters((current) => ({ ...current, page: 1, status }))
              }
            >
              <SelectTrigger id="spark-moderation-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PENDING">Awaiting review</SelectItem>
                <SelectItem value="APPROVED">Included for selection</SelectItem>
                <SelectItem value="SKIPPED">Held from selection</SelectItem>
                <SelectItem value="SELECTED_FOR_WALL">
                  Locked selection
                </SelectItem>
                <SelectItem value="ALL">All mapped history</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label
              htmlFor="spark-moderation-class"
              className="text-sm font-medium"
            >
              Mapped class
            </label>
            <Select
              value={filters.classSectionId || "ALL"}
              disabled={query.isFetching}
              onValueChange={(value) =>
                setFilters((current) => ({
                  ...current,
                  page: 1,
                  classSectionId: value === "ALL" ? "" : value,
                }))
              }
            >
              <SelectTrigger id="spark-moderation-class">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All mapped classes</SelectItem>
                {classes.map((classSection) => (
                  <SelectItem key={classSection.id} value={classSection.id}>
                    {getTenantTeachingClassLabel(classSection)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {query.isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-56 animate-pulse rounded-lg bg-muted"
              />
            ))}
          </div>
        ) : null}
        {query.isError ? (
          <TenantErrorState
            error={query.error}
            onRetry={query.refetch}
            title="Spark moderation queue could not be loaded"
          />
        ) : null}
        {!query.isLoading && !query.isError && !items.length ? (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <Inbox className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
            <p className="font-medium">No responses match this queue</p>
            <p className="text-sm text-muted-foreground">
              Change the mapped class or review-state filter.
            </p>
          </div>
        ) : null}
        {!query.isLoading && !query.isError ? (
          <div className="space-y-3">
            {items.map((response) => (
              <article
                key={response.id}
                className="space-y-4 rounded-lg border p-4"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-semibold">
                      <ActorIdentityLink
                        actor={response.student}
                        tenantScoped
                        relationshipScoped
                      />
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {response.student.admissionNo
                        ? `${response.student.admissionNo} · `
                        : ""}
                      {response.classSection?.displayName || "Mapped class"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary">{response.autoTag}</Badge>
                    <Badge variant="outline">
                      {tenantSparkStatusLabels[response.status] ||
                        response.status}
                    </Badge>
                    {response.nominated ? <Badge>Nominated</Badge> : null}
                  </div>
                </div>
                <div className="rounded-md bg-muted/30 p-3">
                  <p className="whitespace-pre-wrap text-sm">{response.text}</p>
                </div>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p>Prompt: {response.prompt.text}</p>
                  <p>
                    Submitted {formatTenantSparkDateTime(response.submittedAt)}
                  </p>
                  {response.nominator ? (
                    <p>Nominated by <ActorIdentityLink actor={response.nominator} tenantScoped /></p>
                  ) : null}
                  {response.moderator ? (
                    <p>Reviewed by <ActorIdentityLink actor={response.moderator} tenantScoped /></p>
                  ) : null}
                </div>
                {response.allowedActions.length ? (
                  <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                    {response.allowedActions.map((action) => {
                      if (action === "NOMINATE" && response.nominated)
                        return null;
                      const Icon = actionIcon[action];
                      return (
                        <Button
                          key={action}
                          type="button"
                          size="sm"
                          variant={action === "SKIP" ? "outline" : "default"}
                          className="gap-2"
                          onClick={() => setPendingAction({ response, action })}
                        >
                          <Icon className="h-4 w-4" />
                          {tenantSparkActionLabels[action]}
                        </Button>
                      );
                    })}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : null}
        <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages} ·{" "}
            {pagination.total} response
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

      <TenantSparkModerationDialog
        response={pendingAction?.response || null}
        action={pendingAction?.action || null}
        onOpenChange={(open) => {
          if (!open) setPendingAction(null);
        }}
        onCompleted={(notice) => {
          onNotice(notice);
          setPendingAction(null);
        }}
      />
    </Card>
  );
};

export default TenantSparkModeration;
