import { handleGetRequest, handlePatchRequest } from "@/api/common.api";
import FeatureUnavailable from "@/components/common/FeatureUnavailable";
import ReadOnlyPreviewNotice from "@/components/common/ReadOnlyPreviewNotice";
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
import { Label } from "@/components/ui/label";
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { useViewingAs } from "@/hooks/useViewingAs";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  buildNotificationQuery,
  NOTIFICATION_CATEGORIES,
  normalizeNotificationListResponse,
} from "@/utils/notification-inbox";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  MailOpen,
  MessageSquareText,
  RotateCcw,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

const categoryLabels = {
  ACADEMIC: "Academic",
  SPARK_ECHO: "Spark & Echo",
  SCHOOL_NOTICE: "School notice",
  TEACHER_UPDATE: "Teacher update",
  SYSTEM: "System",
};

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const formatDate = (value) => dateFormatter.format(new Date(value));

const actorKindLabels = {
  SCHOOL_ADMIN: "School admin",
  TEACHER: "Teacher",
  STUDENT: "Student",
  SYSTEM_ADMIN: "System admin",
  SYSTEM: "Automated notification",
};

const errorMessage = (error, fallback) =>
  error?.message || error?.errors?.[0]?.message || fallback;

const NotificationInbox = () => {
  const { context, capability } = useSchoolContext();
  const { isReadOnly } = useViewingAs();
  const notificationCapability = capability("notifications");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState("");
  const [readState, setReadState] = useState("ALL");
  const [urgentOnly, setUrgentOnly] = useState(false);

  const queryString = buildNotificationQuery({
    page,
    limit: 20,
    category,
    readState,
    urgent: urgentOnly,
  });

  const notificationsQuery = useQuery({
    queryKey: [
      QUERY_KEYS.SCHOOL.NOTIFICATIONS,
      page,
      category,
      readState,
      urgentOnly,
    ],
    queryFn: async () =>
      normalizeNotificationListResponse(
        await handleGetRequest(
          `${API_ENDPOINTS.SCHOOL.NOTIFICATIONS.INDEX}?${queryString}`,
        ),
      ),
    enabled: notificationCapability.available,
    retry: false,
    placeholderData: (previous) => previous,
  });

  const actionMutation = useMutation({
    mutationFn: async ({ action, recipientId }) => {
      if (action === "read-all") {
        return handlePatchRequest(
          API_ENDPOINTS.SCHOOL.NOTIFICATIONS.READ_ALL,
          {},
        );
      }
      if (action === "read") {
        return handlePatchRequest(
          API_ENDPOINTS.SCHOOL.NOTIFICATIONS.READ(recipientId),
          {},
        );
      }
      if (action === "acknowledge") {
        return handlePatchRequest(
          API_ENDPOINTS.SCHOOL.NOTIFICATIONS.ACKNOWLEDGE(recipientId),
          {},
        );
      }
      throw new Error("Unsupported notification action");
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.SCHOOL.NOTIFICATIONS],
      }),
  });

  const resetFilters = () => {
    setCategory("");
    setReadState("ALL");
    setUrgentOnly(false);
    setPage(1);
  };

  if (!notificationCapability.available) {
    return (
      <FeatureUnavailable capabilityKey="notifications" title="Notifications" />
    );
  }

  const data = notificationsQuery.data;
  const unreadOnPage = data?.items.filter((item) => !item.readAt).length || 0;
  const hasFilters = Boolean(category || readState !== "ALL" || urgentOnly);

  return (
    <main className="space-y-6 p-4 sm:p-6">
      <section className="feature-heading feature-heading--updates">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex items-center gap-2 text-rose-800">
              <Bell className="size-5" aria-hidden="true" />
              <span className="text-sm font-semibold uppercase tracking-wide">
                {context.school.name}
              </span>
            </div>
            <h1 className="mt-2 text-3xl font-semibold text-gray-950">
              Notifications
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              School-scoped notices for{" "}
              {context.user.fullName || "this student"}. Mark read clears an
              ordinary unread message. Acknowledge appears only when the sender
              requests confirmation, and it also marks the message read.
            </p>
          </div>
          {!isReadOnly ? (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                actionMutation.mutate({ action: "read-all", recipientId: null })
              }
              disabled={
                actionMutation.isPending ||
                !data?.pagination.total ||
                readState === "READ"
              }
            >
              <CheckCheck aria-hidden="true" />
              Mark all read
            </Button>
          ) : null}
        </div>
      </section>

      {isReadOnly ? (
        <ReadOnlyPreviewNotice
          title="Notification actions are disabled"
          message="Messages and filters remain available, but previewing does not mark, acknowledge, archive, or otherwise change the student inbox."
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Filter inbox</CardTitle>
          <CardDescription>
            Filters are sent only as the supported category, read state, and
            urgency query fields.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <Label htmlFor="notification-category">Category</Label>
              <select
                id="notification-category"
                value={category}
                onChange={(event) => {
                  setCategory(event.target.value);
                  setPage(1);
                }}
                className="flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="">All categories</option>
                {NOTIFICATION_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {categoryLabels[value]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notification-read-state">Read state</Label>
              <select
                id="notification-read-state"
                value={readState}
                onChange={(event) => {
                  setReadState(event.target.value);
                  setPage(1);
                }}
                className="flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="ALL">All messages</option>
                <option value="UNREAD">Unread only</option>
                <option value="READ">Read only</option>
              </select>
            </div>
            <label className="flex min-h-10 items-center gap-3 self-end rounded-md border px-3 text-sm">
              <input
                type="checkbox"
                checked={urgentOnly}
                onChange={(event) => {
                  setUrgentOnly(event.target.checked);
                  setPage(1);
                }}
                className="size-4 accent-primary"
              />
              Urgent only
            </label>
            <Button
              type="button"
              variant="ghost"
              className="self-end"
              onClick={resetFilters}
              disabled={!hasFilters}
            >
              <RotateCcw aria-hidden="true" />
              Clear filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {actionMutation.isError ? (
        <p
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          {errorMessage(
            actionMutation.error,
            "The notification action could not be completed",
          )}
        </p>
      ) : null}

      {notificationsQuery.isLoading ? (
        <div
          className="flex min-h-64 items-center justify-center gap-3"
          role="status"
        >
          <LoadingSpinner /> Loading notifications...
        </div>
      ) : notificationsQuery.isError ? (
        <Card>
          <CardContent className="p-6 text-center">
            <CircleAlert
              className="mx-auto size-8 text-red-600"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-semibold">Inbox unavailable</h2>
            <p className="mt-2 text-sm text-muted-foreground" role="alert">
              {errorMessage(
                notificationsQuery.error,
                "Notifications could not be loaded",
              )}
            </p>
            <Button
              type="button"
              className="mt-4"
              onClick={() => notificationsQuery.refetch()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : data?.items.length ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {data.pagination.total} total · {unreadOnPage} unread on this page
            </p>
            {notificationsQuery.isFetching ? (
              <span className="text-xs text-muted-foreground" role="status">
                Refreshing...
              </span>
            ) : null}
          </div>
          <section aria-label="Notification messages" className="space-y-4">
            {data.items.map((item) => {
              const actionPending = actionMutation.isPending;
              return (
                <article
                  key={item.recipientId}
                  className={`rounded-xl border bg-white p-5 shadow-sm ${
                    item.readAt ? "" : "border-l-4 border-l-primary"
                  }`}
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">
                          {categoryLabels[item.category]}
                        </Badge>
                        {item.urgent ? (
                          <Badge variant="destructive">Urgent</Badge>
                        ) : null}
                        {!item.readAt ? <Badge>Unread</Badge> : null}
                        {item.requiresAcknowledgement &&
                        !item.acknowledgedAt ? (
                          <Badge variant="outline">
                            Acknowledgement required
                          </Badge>
                        ) : null}
                        {item.acknowledgedAt ? (
                          <Badge variant="success">Acknowledged</Badge>
                        ) : null}
                        {item.archivedAt ? (
                          <Badge variant="outline">Archived</Badge>
                        ) : null}
                      </div>
                      <h2 className="mt-3 text-lg font-semibold text-gray-950">
                        {item.title}
                      </h2>
                      <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-gray-700">
                        <UserRound className="size-4" aria-hidden="true" />
                        From {item.actor.fullName}
                        <span className="font-normal text-muted-foreground">
                          ·{" "}
                          {actorKindLabels[item.actor.kind] || item.actor.kind}
                        </span>
                      </p>
                      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-gray-700">
                        {item.body}
                      </p>
                      <p className="mt-3 text-xs text-muted-foreground">
                        Sent {formatDate(item.createdAt)}
                        {item.readAt
                          ? ` · Read ${formatDate(item.readAt)}`
                          : ""}
                      </p>
                    </div>
                    {item.sourceType === "GROWTH_OBSERVATION" || !isReadOnly ? (
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {item.sourceType === "GROWTH_OBSERVATION" ? (
                          <Button type="button" size="sm" asChild>
                            <Link to="/dashboard/growth?tab=observations">
                              <MessageSquareText aria-hidden="true" />
                              View observations
                            </Link>
                          </Button>
                        ) : null}
                        {!isReadOnly &&
                        !item.readAt &&
                        !item.requiresAcknowledgement ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={actionPending}
                            onClick={() =>
                              actionMutation.mutate({
                                action: "read",
                                recipientId: item.recipientId,
                              })
                            }
                          >
                            <MailOpen aria-hidden="true" />
                            Mark read
                          </Button>
                        ) : null}
                        {!isReadOnly &&
                        item.requiresAcknowledgement &&
                        !item.acknowledgedAt ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={actionPending}
                            onClick={() =>
                              actionMutation.mutate({
                                action: "acknowledge",
                                recipientId: item.recipientId,
                              })
                            }
                          >
                            <Check aria-hidden="true" />
                            Acknowledge
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </section>

          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={
                !data.pagination.hasPrevious || notificationsQuery.isFetching
              }
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              <ChevronLeft aria-hidden="true" />
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {data.pagination.page} of {data.pagination.totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={
                !data.pagination.hasNext || notificationsQuery.isFetching
              }
              onClick={() => setPage((current) => current + 1)}
            >
              Next
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </>
      ) : (
        <Card>
          <CardContent className="p-8 text-center">
            <Bell
              className="mx-auto size-8 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="mt-3 font-semibold">No notifications found</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {hasFilters
                ? "No messages match the current filters."
                : "This student inbox is currently empty."}
            </p>
          </CardContent>
        </Card>
      )}
    </main>
  );
};

export default NotificationInbox;
