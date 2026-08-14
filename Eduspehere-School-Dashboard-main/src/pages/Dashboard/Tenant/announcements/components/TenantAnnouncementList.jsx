/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Megaphone, UserRound } from "lucide-react";
import {
  formatTenantAnnouncementDate,
  getTenantAnnouncementDeliveryText,
  tenantAnnouncementPriorityLabels,
  tenantAnnouncementTargetLabels,
} from "../utils/tenantAnnouncements.utils";

const priorityVariant = (priority) =>
  priority === "URGENT" ? "destructive" : priority === "FYI" ? "secondary" : "outline";

const TenantAnnouncementList = ({ items, hasFilters }) => {
  if (!items.length) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <Megaphone className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium">
          {hasFilters ? "No matching announcements" : "No announcements published"}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? "Adjust the supported audience, priority, or state filters."
            : "Immediate publications will appear here."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <article key={item.id} className="rounded-lg border p-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={item.state === "ACTIVE" ? "default" : "secondary"}>
                {item.state === "ACTIVE" ? "Active" : "Expired"}
              </Badge>
              <Badge variant={priorityVariant(item.priority)}>
                {tenantAnnouncementPriorityLabels[item.priority] || item.priority}
              </Badge>
              <Badge variant="outline">
                {tenantAnnouncementTargetLabels[item.target] || item.target}
              </Badge>
              {item.requiresAck ? <Badge variant="secondary">Acknowledgement required</Badge> : null}
            </div>
            <div>
              <h3 className="font-semibold">{item.title}</h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6">
                {item.body}
              </p>
            </div>
            {item.classTargets.length ? (
              <div className="flex flex-wrap gap-2">
                {item.classTargets.map((target) => (
                  <Badge key={target.id} variant="outline">
                    {target.displayName} · {target.academicYear?.name || "Academic year unavailable"}
                  </Badge>
                ))}
              </div>
            ) : null}
            <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
              <p>{getTenantAnnouncementDeliveryText(item)}</p>
              <p>
                Published {formatTenantAnnouncementDate(item.publishedAt, "Unknown time")}
                {item.author?.fullName ? ` by ${item.author.fullName}` : ""}
              </p>
              <p>Expires {formatTenantAnnouncementDate(item.expiresAt)}</p>
              {item.requiresAck ? (
                <p className="flex items-center gap-1"><UserRound className="h-3 w-3" /> Urgent inbox recipients can acknowledge this notice.</p>
              ) : null}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
};

export default TenantAnnouncementList;
