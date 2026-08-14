/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowRight, Building2 } from "lucide-react";
import DemoSchoolBadge from "../demo/components/DemoSchoolBadge";
import { getSchoolId } from "../utils/school.utils";
import SchoolStatusBadge from "./SchoolStatusBadge";

const SchoolsTable = ({ schools = [], onOpenSchool }) => {
  if (!schools.length) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center">
        <Building2 className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="font-medium">No schools yet</p>
        <p className="text-sm text-muted-foreground">
          Create the first tenant to begin EduSphere setup.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>School</TableHead>
            <TableHead>Contact</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {schools.map((school) => (
            <TableRow
              key={getSchoolId(school)}
              role="link"
              tabIndex={0}
              aria-label={`Open ${school.name}`}
              className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              onClick={() => onOpenSchool(school)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onOpenSchool(school);
                }
              }}
            >
              <TableCell>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{school.name}</span>
                  <DemoSchoolBadge school={school} />
                </div>
                <div className="text-xs text-muted-foreground">
                  {school.code || school.slug || "Code pending"}
                </div>
              </TableCell>
              <TableCell>
                <div className="text-sm">{school.contactEmail || "Not added"}</div>
                <div className="text-xs text-muted-foreground">
                  {school.contactPhone || school.region || "Profile incomplete"}
                </div>
              </TableCell>
              <TableCell>
                <div className="text-sm">{school.type || "Not set"}</div>
                <div className="text-xs text-muted-foreground">
                  {school.category || school.board || "Optional"}
                </div>
              </TableCell>
              <TableCell>
                <SchoolStatusBadge status={school.status} />
              </TableCell>
              <TableCell className="text-right">
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1"
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpenSchool(school);
                  }}
                >
                  Open
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};

export default SchoolsTable;
