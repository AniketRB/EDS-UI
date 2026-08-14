/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { QUERY_KEYS } from "@/utils/api.constants";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Bell, Inbox, Send, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import { hasTenantPermission } from "../utils/tenantContext.utils";
import MarkAllNotificationsReadDialog from "./components/MarkAllNotificationsReadDialog";
import TeacherNoticeDialog from "./components/TeacherNoticeDialog";
import TenantNotificationFilters from "./components/TenantNotificationFilters";
import TenantNotificationList from "./components/TenantNotificationList";
import TenantNotificationsPagination from "./components/TenantNotificationsPagination";
import TenantNotificationsSkeleton from "./components/TenantNotificationsSkeleton";
import TenantSentNoticesPanel from "./components/TenantSentNoticesPanel";
import {
  useAcknowledgeTenantNotification,
  useMarkAllTenantNotificationsRead,
  useMarkTenantNotificationRead,
  useTenantNotifications,
} from "./hooks/useTenantNotifications";
import {
  getTenantNotificationErrorMessage,
  normalizeTenantNotificationPagination,
} from "./utils/tenantNotifications.utils";
import { getTenantSentNoticeAccess } from "./utils/tenantSentNotices.utils";
import {
  canComposeTenantTeacherNotice,
  hasTenantTeacherNoticeComposeAccess,
} from "./utils/tenantTeacherNotice.utils";

const DEFAULT_FILTERS = {
  page: 1,
  limit: 20,
  category: "ALL",
  readState: "ALL",
  urgent: "ALL",
};

const TenantNotificationsContent = ({ tenantContext, viewingAsReadOnly }) => {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [draft, setDraft] = useState({
    category: "ALL",
    readState: "ALL",
    urgent: "ALL",
  });
  const [notice, setNotice] = useState(null);
  const [activeTab, setActiveTab] = useState("inbox");
  const query = useTenantNotifications(filters);
  const readMutation = useMarkTenantNotificationRead();
  const acknowledgeMutation = useAcknowledgeTenantNotification();
  const readAllMutation = useMarkAllTenantNotificationsRead();
  const notifications = Array.isArray(query.data?.items)
    ? query.data.items
    : [];
  const pagination = normalizeTenantNotificationPagination(
    query.data?.pagination,
    filters,
  );
  const hasFilters =
    filters.category !== "ALL" ||
    filters.readState !== "ALL" ||
    filters.urgent !== "ALL";
  const actionError = readMutation.error || acknowledgeMutation.error;
  const showCompose = hasTenantTeacherNoticeComposeAccess(tenantContext);
  const canCompose = canComposeTenantTeacherNotice(
    tenantContext,
    viewingAsReadOnly,
  );
  const sentAccess = getTenantSentNoticeAccess(tenantContext);

  useEffect(
    () => () =>
      queryClient.removeQueries({ queryKey: QUERY_KEYS.TENANT.NOTIFICATIONS }),
    [queryClient],
  );

  if (query.isError && query.error?.response?.status === 403) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  const applyFilters = () =>
    setFilters((current) => ({ ...current, ...draft, page: 1 }));
  const clearFilters = () => {
    const empty = { category: "ALL", readState: "ALL", urgent: "ALL" };
    setDraft(empty);
    setFilters(DEFAULT_FILTERS);
  };

  const markRead = async (recipientId) => {
    readMutation.reset();
    acknowledgeMutation.reset();
    try {
      await readMutation.mutateAsync({ recipientId });
      setNotice({
        title: "Notification marked as read",
        message: "The read state was updated only for your inbox.",
      });
    } catch {
      // The action error is rendered without changing the notification.
    }
  };

  const acknowledge = async (recipientId) => {
    readMutation.reset();
    acknowledgeMutation.reset();
    try {
      await acknowledgeMutation.mutateAsync({ recipientId });
      setNotice({
        title: "Notification acknowledged",
        message: "Acknowledgement also confirms the notification as read.",
      });
    } catch {
      // The action error is rendered without changing the notification.
    }
  };

  const markAllRead = async () => {
    const result = await readAllMutation.mutateAsync({});
    setNotice({
      title: "Inbox updated",
      message: `${Number(result?.updatedCount ?? 0)} unread notification${Number(result?.updatedCount ?? 0) === 1 ? " was" : "s were"} marked as read.`,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">
            School communication
          </p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Read messages you receive and review notices you are permitted to
            oversee.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {showCompose ? (
            <TeacherNoticeDialog disabled={!canCompose} onCreated={setNotice} />
          ) : null}
          {activeTab === "inbox" ? (
            <MarkAllNotificationsReadDialog
              onConfirm={markAllRead}
              isPending={readAllMutation.isPending}
              error={readAllMutation.error}
              onReset={readAllMutation.reset}
              disabled={
                viewingAsReadOnly || query.isLoading || pagination.total === 0
              }
            />
          ) : null}
        </div>
      </div>

      <Alert className="bg-muted/30">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Your notification history is saved</AlertTitle>
        <AlertDescription>
          You can mark notifications as read or acknowledge them when needed.
          Notifications cannot be deleted.
        </AlertDescription>
      </Alert>

      {notice ? (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
          <Bell className="h-4 w-4" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.message}</AlertDescription>
        </Alert>
      ) : null}
      {actionError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Notification was not updated</AlertTitle>
          <AlertDescription>
            {getTenantNotificationErrorMessage(actionError)}
          </AlertDescription>
        </Alert>
      ) : null}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        {sentAccess.canView ? (
          <WorkspaceTabsList className="mb-4 sm:w-fit">
            <WorkspaceTabsTrigger value="inbox" icon={<Inbox />}>
              Inbox
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger value="sent" icon={<Send />}>
              {sentAccess.label}
            </WorkspaceTabsTrigger>
          </WorkspaceTabsList>
        ) : null}
        <TabsContent value="inbox" className="mt-0">
          <Card>
            <CardHeader className="space-y-4">
              <div>
                <CardTitle>Inbox</CardTitle>
                <CardDescription>
                  {pagination.total}{" "}
                  {pagination.total === 1 ? "notification" : "notifications"}
                </CardDescription>
              </div>
              <TenantNotificationFilters
                draft={draft}
                onChange={setDraft}
                onApply={applyFilters}
                onClear={clearFilters}
                canClear={
                  hasFilters ||
                  draft.category !== "ALL" ||
                  draft.readState !== "ALL" ||
                  draft.urgent !== "ALL"
                }
                isFetching={query.isFetching && !query.isLoading}
              />
            </CardHeader>
            <CardContent className="space-y-4">
              {query.isLoading ? <TenantNotificationsSkeleton /> : null}
              {query.isError ? (
                <TenantErrorState
                  error={query.error}
                  onRetry={query.refetch}
                  title="Notifications could not be loaded"
                />
              ) : null}
              {!query.isLoading && !query.isError ? (
                <>
                  <TenantNotificationList
                    notifications={notifications}
                    hasFilters={hasFilters}
                    onMarkRead={markRead}
                    onAcknowledge={acknowledge}
                    readMutation={readMutation}
                    acknowledgeMutation={acknowledgeMutation}
                  />
                  <TenantNotificationsPagination
                    pagination={pagination}
                    onPageChange={(page) =>
                      setFilters((current) => ({ ...current, page }))
                    }
                    disabled={query.isFetching}
                  />
                </>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>
        {sentAccess.canView ? (
          <TabsContent value="sent" className="mt-0">
            <TenantSentNoticesPanel
              access={sentAccess}
              active={activeTab === "sent"}
              cacheScope={`${tenantContext.school.id}:${tenantContext.user.id}:${sentAccess.scope}`}
            />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
};

const TenantNotifications = () => {
  const { tenantContext, viewingAsReadOnly } = useOutletContext();
  if (
    !hasTenantPermission(tenantContext, PERMISSIONS.VIEW_TENANT_NOTIFICATIONS)
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return (
    <TenantNotificationsContent
      tenantContext={tenantContext}
      viewingAsReadOnly={viewingAsReadOnly}
    />
  );
};

export default TenantNotifications;
