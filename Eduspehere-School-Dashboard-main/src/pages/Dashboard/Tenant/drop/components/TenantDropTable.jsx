/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Eye, Inbox } from "lucide-react";
import {
  formatTenantDropDate,
  formatTenantDropRoute,
} from "../utils/tenantDrop.utils";
import TenantDropStatusBadge from "./TenantDropStatusBadge";

const TenantDropTable = ({ submissions, hasFilters, onReview }) => {
  if (!submissions.length) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <Inbox className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium">
          {hasFilters ? "No matching Drop submissions" : "No Drop submissions yet"}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? "Adjust the category or status filters and try again."
            : "New anonymous submissions will appear here for authorized review."}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Category</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Routed to</TableHead>
            <TableHead>Received</TableHead>
            <TableHead>Confidential source</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {submissions.map((submission) => {
            const routes = Array.isArray(submission.routedTo)
              ? submission.routedTo
              : [];
            return (
              <TableRow key={submission.id}>
                <TableCell>
                  <p className="font-medium">
                    {submission.category?.label || "Uncategorized"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {submission.category?.slug || "No category slug"}
                  </p>
                </TableCell>
                <TableCell>
                  <TenantDropStatusBadge status={submission.status} />
                </TableCell>
                <TableCell>
                  <div className="flex max-w-56 flex-wrap gap-1">
                    {routes.length ? (
                      routes.map((route) => (
                        <Badge key={route} variant="secondary">
                          {formatTenantDropRoute(route)}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        School administration
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="min-w-40">
                  {formatTenantDropDate(submission.createdAt)}
                </TableCell>
                <TableCell className="max-w-56 text-sm text-muted-foreground">
                  Source content is hidden in the list. Open the private review.
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={() => onReview(submission)}
                    aria-label={`Review ${submission.category?.label || "Drop"} submission privately`}
                  >
                    <Eye className="h-4 w-4" /> Review
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
};

export default TenantDropTable;
