/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { BellRing, Send } from "lucide-react";
import { formatTenantNotificationDate } from "../utils/tenantNotifications.utils";
import { tenantSentNoticeTargetLabels } from "../utils/tenantSentNotices.utils";

const TenantSentNoticeList = ({ notices, hasFilters, showAuthor }) => {
  if (!notices.length) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <Send className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium">
          {hasFilters
            ? "No matching sent notices"
            : "No notices have been sent"}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? "Try a different search or urgency filter."
            : "Teacher notices will appear here after they are sent."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {notices.map((notice) => {
        const recipientCount = Number(notice.recipientCount ?? 0);
        const readCount = Number(notice.readCount ?? 0);
        const acknowledgedCount = Number(notice.acknowledgedCount ?? 0);
        const readProgress =
          recipientCount > 0
            ? Math.round((readCount / recipientCount) * 100)
            : 0;
        return (
          <article
            key={notice.id}
            className="rounded-lg border bg-background p-4"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <BellRing
                  className={`h-4 w-4 ${notice.urgent ? "text-destructive" : "text-primary"}`}
                />
                <h2 className="font-semibold">{notice.subject}</h2>
                <Badge variant="outline">
                  {tenantSentNoticeTargetLabels[notice.targetType] ??
                    notice.targetType}
                </Badge>
                {notice.urgent ? (
                  <Badge variant="destructive">Urgent</Badge>
                ) : null}
              </div>
              <p className="whitespace-pre-wrap break-words text-sm leading-6">
                {notice.body}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {showAuthor ? (
                  <span>Sent by {notice.author?.fullName}</span>
                ) : null}
                <span>
                  Sent {formatTenantNotificationDate(notice.createdAt)}
                </span>
                <span>
                  {notice.classes
                    ?.map(({ displayName }) => displayName)
                    .join(", ") || "Selected audience"}
                </span>
              </div>
              <div className="grid gap-2 rounded-md bg-muted/40 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="space-y-1.5">
                  <div className="flex justify-between gap-4 text-xs">
                    <span>
                      Read by {readCount} of {recipientCount}
                    </span>
                    <span>{readProgress}%</span>
                  </div>
                  <Progress value={readProgress} className="h-1.5" />
                </div>
                <span className="text-xs text-muted-foreground">
                  {acknowledgedCount} acknowledged
                </span>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};

export default TenantSentNoticeList;
