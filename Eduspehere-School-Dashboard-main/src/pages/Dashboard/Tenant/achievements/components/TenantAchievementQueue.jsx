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
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import { useMemo, useState } from "react";
import TenantErrorState from "../../components/TenantErrorState";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import { useTenantAchievementVerification } from "../hooks/useTenantAchievements";
import {
  canReviewTenantAchievement,
  formatTenantAchievementDate,
  normalizeTenantAchievementPagination,
  getTenantAchievementVisibleQueueItems,
  tenantAchievementStatusLabels,
} from "../utils/tenantAchievements.utils";

const filtersFor = (admin) => ({
  page: 1,
  limit: 20,
  status: admin ? "NEEDS_SECOND_APPROVAL" : "SUBMITTED",
  classSectionId: "",
});

const TenantAchievementQueue = ({
  tenantContext,
  classes,
  admin,
  onReview,
}) => {
  const [filters, setFilters] = useState(() => filtersFor(admin));
  const query = useTenantAchievementVerification(filters, true);
  const assignedClassIds = useMemo(
    () => new Set(classes.map((item) => item.id)),
    [classes],
  );
  const items = useMemo(
    () =>
      getTenantAchievementVisibleQueueItems(
        query.data?.items,
        tenantContext,
        assignedClassIds,
      ),
    [assignedClassIds, query.data?.items, tenantContext],
  );
  const pagination = normalizeTenantAchievementPagination(
    query.data?.pagination,
    filters,
  );

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>
              {admin
                ? "Independent approval queue"
                : "Class achievement verification"}
            </CardTitle>
            <CardDescription>
              {admin
                ? "Administrators receive only records already marked NEEDS_SECOND_APPROVAL and may independently co-sign or decline."
                : "Only current Class Teacher classes are queryable. Subject Teacher mappings never enter this surface."}
            </CardDescription>
          </div>
          <Badge variant="outline">
            Effective status:{" "}
            {tenantAchievementStatusLabels[query.data?.effectiveStatus] ||
              query.data?.effectiveStatus ||
              filters.status}
          </Badge>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="achievement-status-filter"
              className="text-sm font-medium"
            >
              Verification state
            </label>
            {admin ? (
              <div
                id="achievement-status-filter"
                className="rounded-md border bg-muted/30 px-3 py-2 text-sm"
              >
                Independent co-sign required
              </div>
            ) : (
              <Select
                value={filters.status}
                disabled={query.isFetching}
                onValueChange={(status) =>
                  setFilters((current) => ({ ...current, page: 1, status }))
                }
              >
                <SelectTrigger id="achievement-status-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SUBMITTED">Awaiting review</SelectItem>
                  <SelectItem value="NEEDS_SECOND_APPROVAL">
                    Needs independent co-sign
                  </SelectItem>
                  <SelectItem value="VERIFIED">Verified history</SelectItem>
                  <SelectItem value="DECLINED">Not verified history</SelectItem>
                  <SelectItem value="ALL">All assigned history</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
          {!admin ? (
            <div className="space-y-1">
              <label
                htmlFor="achievement-class-filter"
                className="text-sm font-medium"
              >
                Current Class Teacher class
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
                <SelectTrigger id="achievement-class-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All current classes</SelectItem>
                  {classes.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {getTenantTeachingClassLabel(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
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
            title="Achievement verification queue could not be loaded"
          />
        ) : null}
        {!query.isLoading && !query.isError && !items.length ? (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <Award className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
            <p className="font-medium">No achievements match this queue</p>
            <p className="text-sm text-muted-foreground">
              {admin
                ? "No record currently requires an administrator co-sign."
                : "Change the assigned class or history state, or submit new evidence above."}
            </p>
          </div>
        ) : null}
        {!query.isLoading && !query.isError ? (
          <div className="space-y-3">
            {items.map((achievement) => {
              const canReview = canReviewTenantAchievement(
                achievement,
                tenantContext,
                assignedClassIds,
              );
              const originalVerifier =
                achievement.status === "NEEDS_SECOND_APPROVAL" &&
                String(achievement.verifiedByUserId) ===
                  String(tenantContext.user.id);
              return (
                <article
                  key={achievement.id}
                  className="space-y-4 rounded-lg border p-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="font-semibold">{achievement.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        <ActorIdentityLink
                          actor={achievement.student}
                          tenantScoped
                          relationshipScoped
                        />
                        {achievement.student.admissionNo
                          ? ` · ${achievement.student.admissionNo}`
                          : ""}
                        {achievement.classSection?.displayName
                          ? ` · ${achievement.classSection.displayName}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">{achievement.category}</Badge>
                      {achievement.awardedPoints !== null ? (
                        <Badge variant="outline">
                          {achievement.awardedPoints} points
                        </Badge>
                      ) : achievement.pointRange ? (
                        <Badge variant="outline">
                          {achievement.pointRange.min}–
                          {achievement.pointRange.max} points
                        </Badge>
                      ) : null}
                      <Badge
                        variant={
                          achievement.status === "DECLINED"
                            ? "destructive"
                            : achievement.status === "VERIFIED"
                              ? "default"
                              : "outline"
                        }
                      >
                        {tenantAchievementStatusLabels[achievement.status] ||
                          achievement.status}
                      </Badge>
                    </div>
                  </div>
                  {achievement.description ? (
                    <p className="whitespace-pre-wrap rounded-md bg-muted/30 p-3 text-sm">
                      {achievement.description}
                    </p>
                  ) : null}
                  <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                    <p>
                      Submitted{" "}
                      {formatTenantAchievementDate(achievement.createdAt)}
                    </p>
                    <p>
                      Submitted by{" "}
                      <ActorIdentityLink
                        actor={achievement.submittedBy}
                        tenantScoped
                      >
                        {achievement.submittedBy?.fullName || "School member"}
                      </ActorIdentityLink>
                    </p>
                    {achievement.verifiedByName ? (
                      <p>Initial verifier: {achievement.verifiedByName}</p>
                    ) : null}
                    {achievement.secondApproverName ? (
                      <p>Second approver: {achievement.secondApproverName}</p>
                    ) : null}
                  </div>
                  {achievement.evidenceUrl ? (
                    <a
                      href={achievement.evidenceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
                    >
                      Open HTTPS evidence{" "}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <p className="text-sm text-destructive">
                      Safe HTTPS evidence is unavailable; approval is disabled.
                    </p>
                  )}
                  {originalVerifier ? (
                    <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                      Independent approval is required. The original verifier
                      cannot co-sign this record.
                    </p>
                  ) : null}
                  {canReview ? (
                    <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                      <Button
                        type="button"
                        size="sm"
                        className="gap-2"
                        disabled={!achievement.evidenceUrl}
                        onClick={() => onReview(achievement, "APPROVE")}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {achievement.status === "NEEDS_SECOND_APPROVAL"
                          ? "Approve co-sign"
                          : "Verify"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className="gap-2"
                        onClick={() => onReview(achievement, "DECLINE")}
                      >
                        <ShieldX className="h-4 w-4" /> Not verified
                      </Button>
                    </div>
                  ) : achievement.status === "NEEDS_SECOND_APPROVAL" ? (
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <ShieldCheck className="h-3.5 w-3.5" /> Waiting for an
                      eligible independent reviewer.
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : null}
        <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages} ·{" "}
            {pagination.total} record{pagination.total === 1 ? "" : "s"}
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

export default TenantAchievementQueue;
