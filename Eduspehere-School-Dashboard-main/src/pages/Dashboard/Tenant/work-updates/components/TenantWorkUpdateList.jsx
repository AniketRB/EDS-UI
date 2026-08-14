/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClipboardCheck, Pencil, UserRound } from "lucide-react";
import { formatTenantWorkUpdateDate } from "../utils/tenantWorkUpdates.utils";
import ActorIdentityLink from "../../components/ActorIdentityLink";

const TenantWorkUpdateList = ({ items, hasFilters, canEdit, onEdit }) => {
  if (!items.length) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <ClipboardCheck className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium">{hasFilters ? "No matching work updates" : "No visible work updates"}</p>
        <p className="text-sm text-muted-foreground">{hasFilters ? "Adjust the allowed filters and try again." : "Updates will appear within the API-confirmed visibility scope."}</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <article key={item.id} className="rounded-lg border p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={item.completed ? "default" : "outline"}>{item.completed ? "Completed" : "In progress"}</Badge>
                <Badge variant={item.sharedWithAdmin ? "secondary" : "outline"}>{item.sharedWithAdmin ? "Shared with admin" : "Private"}</Badge>
                {item.teacher ? <span className="flex items-center gap-1 text-xs text-muted-foreground"><UserRound className="h-3 w-3" /> <ActorIdentityLink actor={{ userId: item.teacher.id, kind: "TEACHER", fullName: item.teacher.fullName }} tenantScoped />{item.teacher.teacherProfile?.title ? ` · ${item.teacher.teacherProfile.title}` : ""}</span> : null}
              </div>
              <p className="whitespace-pre-wrap break-words text-sm leading-6">{item.text}</p>
              <p className="text-xs text-muted-foreground">Created {formatTenantWorkUpdateDate(item.createdAt)}</p>
            </div>
            {canEdit ? (
              <Button type="button" variant="outline" size="sm" className="shrink-0 gap-2" onClick={() => onEdit(item)}><Pencil className="h-4 w-4" /> Edit</Button>
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
};

export default TenantWorkUpdateList;
