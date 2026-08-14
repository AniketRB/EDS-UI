/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const profileLabel = (kind, profile = {}) =>
  kind === "TEACHER"
    ? [profile.employeeNo, profile.title].filter(Boolean).join(" · ") ||
      "No optional profile fields"
    : [profile.admissionNo, profile.rollNo, profile.guardianName]
        .filter(Boolean)
        .join(" · ") || "No optional profile fields";

const TenantBulkImportPreview = ({ parsed }) => {
  if (!parsed?.users?.length) return null;
  const preview = parsed.users.slice(0, 5);
  return (
    <section
      className="space-y-3 rounded-lg border p-4"
      aria-labelledby="bulk-preview-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 id="bulk-preview-heading" className="text-sm font-semibold">
            Validated preview
          </h3>
          <p className="text-xs text-muted-foreground">
            All rows will commit together or all will roll back.
          </p>
        </div>
        <Badge variant="secondary">{parsed.users.length} validated</Badge>
      </div>
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Profile</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {preview.map((user) => (
              <TableRow key={user.email}>
                <TableCell className="font-medium">{user.fullName}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell className="text-muted-foreground">
                  {profileLabel(parsed.kind, user.profile)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {parsed.users.length > preview.length ? (
        <p className="text-xs text-muted-foreground">
          Previewing 5 of {parsed.users.length} rows. The complete file has been
          validated.
        </p>
      ) : null}
    </section>
  );
};

export default TenantBulkImportPreview;
