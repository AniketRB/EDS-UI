/* eslint-disable react/prop-types */
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { groupTenantPermissions } from "../utils/tenantRbac.utils";

const PermissionChecklist = ({
  permissions,
  selectedIds,
  actorPermissions,
  onToggle,
  readOnly = false,
}) => {
  const selected = new Set(selectedIds);
  const held = new Set(actorPermissions);
  const groups = groupTenantPermissions(permissions);

  if (!groups.length) {
    return (
      <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No canonical permissions are available.
      </div>
    );
  }

  return (
    <div className="max-h-[26rem] space-y-4 overflow-y-auto pr-1">
      {groups.map((group) => (
        <section
          key={group.moduleName}
          className="rounded-lg border bg-muted/15 p-3"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold capitalize">
              {group.moduleName.replace(/[-_]+/g, " ")}
            </h3>
            <Badge variant="outline">{group.items.length}</Badge>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {group.items.map((permission) => {
              const checked = selected.has(permission.id);
              const grantable = held.has(permission.slug);
              const disabled = readOnly || (!grantable && !checked);
              const inputId = `permission-${permission.id}`;
              return (
                <div
                  key={permission.id}
                  className={`flex items-start gap-3 rounded-md border bg-background p-3 ${
                    disabled ? "opacity-65" : ""
                  }`}
                >
                  <Checkbox
                    id={inputId}
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={(value) =>
                      onToggle(permission.id, value === true)
                    }
                    aria-describedby={`${inputId}-description`}
                  />
                  <div className="min-w-0 space-y-1">
                    <Label htmlFor={inputId} className="text-sm font-medium">
                      {permission.name}
                    </Label>
                    <p
                      id={`${inputId}-description`}
                      className="break-words text-xs text-muted-foreground"
                    >
                      {permission.slug}
                      {!grantable ? " · You cannot grant this permission" : ""}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};

export default PermissionChecklist;
