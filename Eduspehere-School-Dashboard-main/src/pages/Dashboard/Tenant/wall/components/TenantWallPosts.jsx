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
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FilePenLine,
  Image,
  MessageSquareWarning,
  School,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import { useMemo, useState } from "react";
import TenantErrorState from "../../components/TenantErrorState";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import {
  usePromoteTenantClassWallPost,
  useTenantWallPosts,
} from "../hooks/useTenantWall";
import {
  canPromoteTenantClassWallPost,
  canReviewTenantWallPost,
  canReviseTenantWallPost,
  formatTenantWallDateTime,
  isTenantWallSelfReviewBlocked,
  normalizeTenantWallPagination,
  tenantWallContentTypeLabels,
  tenantWallStatusLabels,
  hasTenantWallScope,
} from "../utils/tenantWall.utils";
import TenantWallReviewDialog from "./TenantWallReviewDialog";
import TenantWallRevisionDialog from "./TenantWallRevisionDialog";

const defaultFilters = {
  page: 1,
  limit: 20,
  status: "ALL",
  scope: "ALL",
  classSectionId: "",
  contentType: "",
};

const TenantWallPosts = ({ tenantContext, admin, onNotice }) => {
  const [filters, setFilters] = useState(() => ({
    ...defaultFilters,
    status: "ALL",
  }));
  const [revisionPost, setRevisionPost] = useState(null);
  const [pendingReview, setPendingReview] = useState(null);
  const promoteMutation = usePromoteTenantClassWallPost();
  const query = useTenantWallPosts(filters, true);
  const items = useMemo(
    () => (Array.isArray(query.data?.items) ? query.data.items : []),
    [query.data?.items],
  );
  const pagination = normalizeTenantWallPagination(
    query.data?.pagination,
    filters,
  );

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div>
          <CardTitle>
            {admin ? "School review queue" : "My Wall submissions"}
          </CardTitle>
          <CardDescription>
            {admin
              ? "Review tenant-scoped submissions while preserving independent approval and consent policy."
              : "Track only your own submissions and revise records when changes are requested."}
          </CardDescription>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="wall-scope-filter" className="text-sm font-medium">
              Wall
            </label>
            <Select
              value={filters.scope}
              disabled={query.isFetching}
              onValueChange={(scope) =>
                setFilters((current) => ({ ...current, page: 1, scope }))
              }
            >
              <SelectTrigger id="wall-scope-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Class and School</SelectItem>
                {hasTenantWallScope(tenantContext, "CLASS") ? (
                  <SelectItem value="CLASS">Class Wall</SelectItem>
                ) : null}
                {hasTenantWallScope(tenantContext, "SCHOOL") ? (
                  <SelectItem value="SCHOOL">School Wall</SelectItem>
                ) : null}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label htmlFor="wall-status-filter" className="text-sm font-medium">
              Status
            </label>
            <Select
              value={filters.status}
              disabled={query.isFetching}
              onValueChange={(status) =>
                setFilters((current) => ({ ...current, page: 1, status }))
              }
            >
              <SelectTrigger id="wall-status-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All states</SelectItem>
                <SelectItem value="PENDING_REVIEW">Awaiting review</SelectItem>
                <SelectItem value="REQUESTED_CHANGES">
                  Changes requested
                </SelectItem>
                <SelectItem value="DECLINED">Declined</SelectItem>
                <SelectItem value="PUBLISHED">Published</SelectItem>
                <SelectItem value="ARCHIVED">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label htmlFor="wall-type-filter" className="text-sm font-medium">
              Post type
            </label>
            <Select
              value={filters.contentType || "ALL"}
              disabled={query.isFetching}
              onValueChange={(value) =>
                setFilters((current) => ({
                  ...current,
                  page: 1,
                  contentType: value === "ALL" ? "" : value,
                }))
              }
            >
              <SelectTrigger id="wall-type-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All supported types</SelectItem>
                {Object.entries(tenantWallContentTypeLabels).map(
                  ([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ),
                )}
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
                className="h-64 animate-pulse rounded-lg bg-muted"
              />
            ))}
          </div>
        ) : null}
        {query.isError ? (
          <TenantErrorState
            error={query.error}
            onRetry={query.refetch}
            title="School Wall posts could not be loaded"
          />
        ) : null}
        {!query.isLoading && !query.isError && !items.length ? (
          <div className="rounded-lg border border-dashed p-10 text-center">
            <Image className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
            <p className="font-medium">No Wall posts match these filters</p>
            <p className="text-sm text-muted-foreground">
              Change the state or post-type filter.
            </p>
          </div>
        ) : null}
        {!query.isLoading && !query.isError ? (
          <div className="space-y-4">
            {items.map((post) => {
              const canReview = canReviewTenantWallPost(post, tenantContext);
              const canRevise = canReviseTenantWallPost(post, tenantContext);
              const selfReviewBlocked = isTenantWallSelfReviewBlocked(
                post,
                tenantContext,
              );
              const canPromote = canPromoteTenantClassWallPost(
                post,
                tenantContext,
              );
              return (
                <article
                  key={post.id}
                  className="space-y-4 rounded-lg border p-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h3 className="font-semibold">
                        {post.title || "Untitled post"}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        <ActorIdentityLink actor={post.author} tenantScoped>
                          {post.author?.fullName || "School staff"}
                        </ActorIdentityLink>{" "}
                        ·{" "}
                        {formatTenantWallDateTime(post.createdAt)}
                        {post.classSection?.displayName
                          ? ` · ${post.classSection.displayName}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">
                        {post.scope === "CLASS"
                          ? "Class Wall · "
                          : "School Wall · "}
                        {tenantWallContentTypeLabels[post.contentType] ||
                          post.contentType}
                      </Badge>
                      <Badge
                        variant={
                          post.status === "DECLINED"
                            ? "destructive"
                            : post.status === "PUBLISHED"
                              ? "default"
                              : "outline"
                        }
                      >
                        {tenantWallStatusLabels[post.status] || post.status}
                      </Badge>
                      {post.students.length ? (
                        <Badge
                          variant={post.consentFlag ? "default" : "outline"}
                        >
                          Consent {post.consentFlag ? "complete" : "required"}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  {post.body ? (
                    <p className="whitespace-pre-wrap rounded-md bg-muted/30 p-3 text-sm">
                      {post.body}
                    </p>
                  ) : null}
                  {post.media.length ? (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {post.media.map((item) => (
                        <a
                          key={item.url}
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="overflow-hidden rounded-md border"
                        >
                          <img
                            src={item.url}
                            alt={item.alt}
                            className="aspect-video w-full object-cover"
                          />
                          <span className="block p-2 text-xs text-muted-foreground">
                            {item.alt}
                          </span>
                        </a>
                      ))}
                    </div>
                  ) : null}
                  {post.students.length ? (
                    <div className="flex flex-wrap gap-2">
                      {post.students.map((student, index) => (
                        <Badge
                          key={`${student.admissionNo}-${student.fullName}-${index}`}
                          variant="outline"
                        >
                          <ActorIdentityLink
                            actor={student}
                            tenantScoped
                            relationshipScoped
                          />
                          {student.admissionNo
                            ? ` · ${student.admissionNo}`
                            : ""}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                  <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
                    <p>
                      Review deadline{" "}
                      {formatTenantWallDateTime(post.reviewDeadlineAt)}
                    </p>
                    <p>
                      Published {formatTenantWallDateTime(post.publishedAt)}
                    </p>
                    <p>Pin expiry {formatTenantWallDateTime(post.pinExpiry)}</p>
                    <p>
                      {post.sourceType
                        ? `Canonical source: ${post.sourceType}`
                        : "Staff-authored source"}
                    </p>
                  </div>
                  {post.reviews.length ? (
                    <div className="space-y-2 border-t pt-3">
                      <p className="text-sm font-medium">Review history</p>
                      {post.reviews.map((review, index) => (
                        <div
                          key={`${review.reviewedAt}-${index}`}
                          className="rounded-md bg-muted/30 p-3 text-sm"
                        >
                          <p className="font-medium">
                            {review.action} ·{" "}
                            <ActorIdentityLink actor={review.reviewer} tenantScoped>
                              {review.reviewer?.fullName || "Administrator"}
                            </ActorIdentityLink>
                          </p>
                          {review.note ? (
                            <p className="mt-1 text-muted-foreground">
                              {review.note}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {selfReviewBlocked ? (
                    <Alert>
                      <ShieldCheck className="h-4 w-4" />
                      <AlertTitle>
                        Another administrator must review this
                      </AlertTitle>
                      <AlertDescription>
                        You created this post, so a different School Admin or
                        Principal must review it before it can be published.
                      </AlertDescription>
                    </Alert>
                  ) : null}
                  {canRevise || canReview || canPromote ? (
                    <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                      {canPromote ? (
                        <Button
                          type="button"
                          size="sm"
                          className="gap-2"
                          disabled={promoteMutation.isPending}
                          onClick={async () => {
                            try {
                              const result = await promoteMutation.mutateAsync(
                                post.id,
                              );
                              onNotice({
                                title: "Promoted to School Wall",
                                message: result.idempotentReplay
                                  ? "This Class Wall post was already promoted."
                                  : "The Class Wall post remains in its class and is now also on the School Wall.",
                              });
                            } catch (error) {
                              onNotice({
                                title: "Promotion failed",
                                message:
                                  error?.response?.data?.message ||
                                  error?.message ||
                                  "The post could not be promoted.",
                              });
                            }
                          }}
                        >
                          <School className="h-4 w-4" /> Promote to School Wall
                        </Button>
                      ) : null}
                      {canRevise ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="gap-2"
                          onClick={() => setRevisionPost(post)}
                        >
                          <FilePenLine className="h-4 w-4" /> Revise requested
                          fields
                        </Button>
                      ) : null}
                      {canReview ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            className="gap-2"
                            onClick={() =>
                              setPendingReview({ post, action: "APPROVE" })
                            }
                          >
                            <CheckCircle2 className="h-4 w-4" /> Approve
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="gap-2"
                            onClick={() =>
                              setPendingReview({
                                post,
                                action: "REQUEST_CHANGES",
                              })
                            }
                          >
                            <MessageSquareWarning className="h-4 w-4" /> Request
                            changes
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            className="gap-2"
                            onClick={() =>
                              setPendingReview({ post, action: "DECLINE" })
                            }
                          >
                            <ShieldX className="h-4 w-4" /> Decline
                          </Button>
                        </>
                      ) : null}
                    </div>
                  ) : post.status === "PENDING_REVIEW" && !selfReviewBlocked ? (
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock3 className="h-3.5 w-3.5" /> Waiting for an eligible
                      administrator.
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
            {pagination.total} posts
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

      <TenantWallRevisionDialog
        post={revisionPost}
        onOpenChange={(open) => {
          if (!open) setRevisionPost(null);
        }}
        onCompleted={(notice) => {
          onNotice(notice);
          setRevisionPost(null);
        }}
      />
      <TenantWallReviewDialog
        post={pendingReview?.post || null}
        action={pendingReview?.action || null}
        onOpenChange={(open) => {
          if (!open) setPendingReview(null);
        }}
        onCompleted={(notice) => {
          onNotice(notice);
          setPendingReview(null);
        }}
      />
    </Card>
  );
};

export default TenantWallPosts;
