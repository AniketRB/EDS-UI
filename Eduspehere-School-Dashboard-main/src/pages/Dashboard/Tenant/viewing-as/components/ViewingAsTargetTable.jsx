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
import { Eye, GraduationCap, UserRound } from "lucide-react";
import {
  getViewingAsTargetContextSummary,
  getViewingAsTargetProfileSummary,
} from "../utils/tenantViewingAs.utils";

const ViewingAsTargetTable = ({ targets, hasFilters, onPrepare }) => {
  if (!targets.length) {
    return (
      <div className="rounded-lg border border-dashed px-5 py-12 text-center">
        <UserRound className="mx-auto h-8 w-8 text-muted-foreground" />
        <p className="mt-3 font-medium">No eligible targets found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {hasFilters
            ? "Adjust the search or target type."
            : "Only active teachers and students with completed onboarding are eligible."}
        </p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Target</TableHead>
          <TableHead>School context</TableHead>
          <TableHead>Roles</TableHead>
          <TableHead className="text-right">Support action</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {targets.map((target) => (
          <TableRow key={target.id}>
            <TableCell>
              <div className="flex items-start gap-3">
                <div className="mt-0.5 rounded-full bg-muted p-2" aria-hidden="true">
                  {target.kind === "TEACHER" ? (
                    <UserRound className="h-4 w-4" />
                  ) : (
                    <GraduationCap className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <p className="font-medium">{target.fullName}</p>
                  <p className="text-xs text-muted-foreground">
                    {getViewingAsTargetProfileSummary(target)}
                  </p>
                  <Badge variant="outline" className="mt-1.5">
                    {target.kind === "TEACHER" ? "Teacher" : "Student"}
                  </Badge>
                </div>
              </div>
            </TableCell>
            <TableCell className="max-w-72 text-sm text-muted-foreground">
              {getViewingAsTargetContextSummary(target)}
            </TableCell>
            <TableCell>
              <div className="flex max-w-64 flex-wrap gap-1">
                {target.roles.length ? (
                  target.roles.map((role) => (
                    <Badge key={role.slug} variant="secondary">
                      {role.name}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-muted-foreground">No active role label</span>
                )}
              </div>
            </TableCell>
            <TableCell className="text-right">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onPrepare(target)}
              >
                <Eye className="h-4 w-4" /> Prepare preview
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};

export default ViewingAsTargetTable;
