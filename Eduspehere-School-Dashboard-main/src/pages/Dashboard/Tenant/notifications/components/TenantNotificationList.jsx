/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bell, Check, CheckCheck, Inbox, Loader2 } from "lucide-react";
import {
  formatTenantNotificationDate,
  tenantNotificationCategoryLabels,
} from "../utils/tenantNotifications.utils";

const TenantNotificationList = ({
  notifications,
  hasFilters,
  onMarkRead,
  onAcknowledge,
  readMutation,
  acknowledgeMutation,
}) => {
  if (!notifications.length) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <Inbox className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium">
          {hasFilters ? "No matching notifications" : "Your inbox is clear"}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? "Adjust the category, read state, or urgency filters."
            : "New school notifications will appear here."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {notifications.map((notification) => {
        const anyActionPending =
          readMutation.isPending || acknowledgeMutation.isPending;
        const markingThis =
          readMutation.isPending &&
          readMutation.variables?.recipientId === notification.recipientId;
        const acknowledgingThis =
          acknowledgeMutation.isPending &&
          acknowledgeMutation.variables?.recipientId === notification.recipientId;
        return (
          <article
            key={notification.recipientId}
            className={`rounded-lg border p-4 ${notification.readAt ? "bg-background" : "border-primary/30 bg-primary/[0.03]"}`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Bell className={`h-4 w-4 ${notification.urgent ? "text-destructive" : "text-primary"}`} />
                  <h2 className="font-semibold">{notification.title}</h2>
                  {!notification.readAt ? <Badge>Unread</Badge> : <Badge variant="outline">Read</Badge>}
                  {notification.urgent ? <Badge variant="destructive">Urgent</Badge> : null}
                  {notification.acknowledgedAt ? <Badge variant="secondary">Acknowledged</Badge> : null}
                  {notification.archivedAt ? <Badge variant="outline">Archived</Badge> : null}
                </div>
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
                  {notification.body}
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>{tenantNotificationCategoryLabels[notification.category] || notification.category}</span>
                  <span>Sent {formatTenantNotificationDate(notification.createdAt)}</span>
                  {notification.readAt ? <span>Read {formatTenantNotificationDate(notification.readAt)}</span> : null}
                  {notification.acknowledgedAt ? <span>Acknowledged {formatTenantNotificationDate(notification.acknowledgedAt)}</span> : null}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {!notification.readAt ? (
                  <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => onMarkRead(notification.recipientId)} disabled={anyActionPending}>
                    {markingThis ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    Mark read
                  </Button>
                ) : null}
                {!notification.acknowledgedAt ? (
                  <Button type="button" size="sm" className="gap-2" onClick={() => onAcknowledge(notification.recipientId)} disabled={anyActionPending}>
                    {acknowledgingThis ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
                    Acknowledge
                  </Button>
                ) : null}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};

export default TenantNotificationList;
