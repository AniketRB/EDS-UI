/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Eye, ScrollText } from "lucide-react";
import { formatTenantAuditDate } from "../utils/tenantAudit.utils";
import ActorIdentityLink from "../../components/ActorIdentityLink";

const TenantAuditTable = ({ items, hasFilters, onInspect }) => {
  if (!items.length) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <ScrollText className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium">
          {hasFilters ? "No matching audit activity" : "No visible audit activity"}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? "Adjust the action, entity, or time range filters."
            : "Activity will appear according to the visibility returned by the API."}
        </p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Time</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Entity</TableHead>
            <TableHead>Actor</TableHead>
            <TableHead>Source</TableHead>
            <TableHead className="text-right">Details</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              <TableCell className="min-w-40">{formatTenantAuditDate(item.createdAt)}</TableCell>
              <TableCell><Badge variant="outline">{item.action}</Badge></TableCell>
              <TableCell>
                <p className="font-medium">{item.entityType}</p>
                <p className="max-w-48 truncate text-xs text-muted-foreground">{item.entityId}</p>
              </TableCell>
              <TableCell>
                {item.actor ? (
                  <>
                    <p className="font-medium"><ActorIdentityLink actor={{ ...item.actor, userId: item.actor.id }} tenantScoped /></p>
                    <p className="text-xs text-muted-foreground">{item.actor.kind}</p>
                  </>
                ) : (
                  <span className="text-sm text-muted-foreground">System or unavailable</span>
                )}
              </TableCell>
              <TableCell className="max-w-48 truncate text-sm text-muted-foreground">
                {item.metadata?.source || "Not provided"}
              </TableCell>
              <TableCell className="text-right">
                <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => onInspect(item)}>
                  <Eye className="h-4 w-4" /> Inspect
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default TenantAuditTable;
