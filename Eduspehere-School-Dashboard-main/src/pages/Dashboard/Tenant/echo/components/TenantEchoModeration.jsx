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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  ChevronLeft,
  ChevronRight,
  ClockAlert,
  MessageSquareQuote,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import TenantErrorState from "../../components/TenantErrorState";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import { useTenantEchoModeration } from "../hooks/useTenantEcho";
import {
  formatTenantEchoDate,
  getTenantEchoReviewTiming,
  normalizeTenantEchoPagination,
  tenantEchoArchiveReasonLabels,
} from "../utils/tenantEcho.utils";

const DEFAULT_FILTERS = {
  page: 1,
  limit: 20,
  state: "PENDING",
  classSectionId: "",
  overdueOnly: false,
};

const TenantEchoModeration = ({
  classes,
  teachingError,
  onModerate,
  allowPromotion,
}) => {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const query = useTenantEchoModeration(filters, true);
  const items = useMemo(
    () => (Array.isArray(query.data?.items) ? query.data.items : []),
    [query.data?.items],
  );
  const pagination = normalizeTenantEchoPagination(
    query.data?.pagination,
    filters,
  );
  const assignedClassIds = useMemo(
    () => new Set(classes.map((item) => item.id)),
    [classes],
  );

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div>
          <CardTitle>Assigned Class Teacher queue</CardTitle>
          <CardDescription>
            Reflection text is returned only for current Class Teacher
            assignments. Subject Teacher mappings never receive moderation
            actions.
          </CardDescription>
        </div>
        {!classes.length ? (
          <Alert>
            <ShieldCheck className="h-4 w-4" />
            <AlertTitle>No class assigned to you</AlertTitle>
            <AlertDescription>
              There is nothing for you to review right now. You can still use
              the Class Wall and School Wall tabs.
              {teachingError ? " Your class details could not be loaded." : ""}
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="echo-queue-state" className="text-sm font-medium">
              Queue state
            </label>
            <Select
              value={filters.state}
              disabled={query.isFetching}
              onValueChange={(state) =>
                setFilters((current) => ({ ...current, page: 1, state }))
              }
            >
              <SelectTrigger id="echo-queue-state">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PENDING">Pending only</SelectItem>
                <SelectItem value="ALL">Full assigned history</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label htmlFor="echo-queue-class" className="text-sm font-medium">
              Assigned class
            </label>
            <Select
              value={filters.classSectionId || "ALL"}
              disabled={query.isFetching || !classes.length}
              onValueChange={(value) =>
                setFilters((current) => ({
                  ...current,
                  page: 1,
                  classSectionId: value === "ALL" ? "" : value,
                }))
              }
            >
              <SelectTrigger id="echo-queue-class">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All assigned classes</SelectItem>
                {classes.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {getTenantTeachingClassLabel(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <div>
              <label
                htmlFor="echo-overdue-only"
                className="text-sm font-medium"
              >
                Overdue only
              </label>
              <p className="text-xs text-muted-foreground">Past 48 hours</p>
            </div>
            <Switch
              id="echo-overdue-only"
              checked={filters.overdueOnly}
              disabled={query.isFetching}
              onCheckedChange={(overdueOnly) =>
                setFilters((current) => ({
                  ...current,
                  page: 1,
                  overdueOnly,
                  state: overdueOnly ? "PENDING" : current.state,
                }))
              }
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {query.isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-44 animate-pulse rounded-lg bg-muted"
              />
            ))}
          </div>
        ) : null}
        {query.isError ? (
          <TenantErrorState
            error={query.error}
            onRetry={query.refetch}
            title="Echo moderation queue could not be loaded"
          />
        ) : null}
        {!query.isLoading && !query.isError && !items.length ? (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <ShieldCheck className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
            <p className="font-medium">No assigned Echoes match this queue</p>
            <p className="text-sm text-muted-foreground">
              Subject mappings do not grant moderation actions. Class Teacher
              items appear only when the backend confirms a current assignment.
            </p>
          </div>
        ) : null}
        {!query.isLoading && !query.isError ? (
          <div className="space-y-3">
            {items.map((echo) => {
              const canModerate =
                echo.status === "PENDING" &&
                assignedClassIds.has(echo.classSection?.id);
              return (
                <article
                  key={echo.id}
                  className="space-y-4 rounded-lg border p-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="font-semibold">
                        <ActorIdentityLink
                          actor={echo.student}
                          tenantScoped
                          relationshipScoped
                        />
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {echo.classSection?.displayName || "Assigned class"} ·
                        Submitted {formatTenantEchoDate(echo.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={echo.overdue ? "destructive" : "outline"}>
                        {echo.overdue
                          ? "Overdue"
                          : echo.status === "ARCHIVED"
                            ? "Discarded"
                            : echo.status === "ACKNOWLEDGED"
                              ? "Acknowledged"
                              : echo.status}
                      </Badge>
                      {echo.conductBonus > 0 ? (
                        <Badge>+{echo.conductBonus} points</Badge>
                      ) : null}
                    </div>
                  </div>
                  <p className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md bg-muted/30 p-3 text-sm">
                    {echo.text}
                  </p>
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <ClockAlert className="h-3.5 w-3.5" />
                    {getTenantEchoReviewTiming(echo)}
                  </p>
                  {echo.remark ? (
                    <p className="rounded-md border p-3 text-sm">
                      <span className="font-medium">Teacher remark:</span>{" "}
                      {echo.remark.text}
                    </p>
                  ) : null}
                  {echo.status === "ARCHIVED" && echo.archiveReason ? (
                    <p className="text-sm text-muted-foreground">
                      Discard reason:{" "}
                      {tenantEchoArchiveReasonLabels[echo.archiveReason] ||
                        echo.archiveReason}
                    </p>
                  ) : null}
                  {echo.status === "ARCHIVED" && echo.moderationRemark ? (
                    <p className="rounded-md border bg-muted/20 p-3 text-sm">
                      <span className="font-medium">
                        Private discard remark:
                      </span>{" "}
                      {echo.moderationRemark}
                    </p>
                  ) : null}
                  {canModerate ? (
                    <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                      {allowPromotion ? (
                        <Button
                          type="button"
                          size="sm"
                          className="gap-2"
                          onClick={() => onModerate(echo, "PROMOTE_TO_WALL")}
                        >
                          <MessageSquareQuote className="h-4 w-4" /> Promote to
                          wall
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className="gap-2"
                        onClick={() => onModerate(echo, "ARCHIVE")}
                      >
                        <Trash2 className="h-4 w-4" /> Discard
                      </Button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : null}
        <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages} ·{" "}
            {pagination.total} assigned item{pagination.total === 1 ? "" : "s"}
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
  );
};

export default TenantEchoModeration;
