/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Archive,
  BellRing,
  BookOpenCheck,
  ExternalLink,
  File,
  FileText,
  Link,
  ListChecks,
  Video,
  UsersRound,
} from "lucide-react";
import {
  formatTenantResourceDate,
  tenantResourceTargetLabels,
  tenantResourceTypeLabels,
} from "../utils/tenantResources.utils";
import { tenantResponseActivityTypes } from "../schemas/tenantResources.schemas";

const iconFor = Object.freeze({
  NOTE: FileText,
  HOMEWORK: BookOpenCheck,
  LINK: Link,
  VIDEO: Video,
  FILE: File,
  REFLECTION: FileText,
  OPINION: BookOpenCheck,
  OBSERVATION: File,
  POLL: ListChecks,
  SURVEY: ListChecks,
});

const TenantResourceList = ({ items, hasFilters, onAction, onHomework }) => {
  if (!items.length) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center">
        <BookOpenCheck className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
        <p className="font-medium">
          {hasFilters
            ? "No learning activities match these filters"
            : "No learning activities published yet"}
        </p>
        <p className="text-sm text-muted-foreground">
          {hasFilters
            ? "Change the type or lifecycle filter and try again."
            : "Publish from your live teaching assignments when content is ready."}
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {items.map((resource) => {
        const Icon = iconFor[resource.type] || FileText;
        const acceptsResponse = tenantResponseActivityTypes.includes(
          resource.type,
        );
        const completed = acceptsResponse
          ? resource._count.submissions
          : resource._count.acknowledgements;
        return (
          <Card key={resource.id} className="flex min-w-0 flex-col">
            <CardHeader className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="rounded-lg border bg-muted/40 p-2">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <CardTitle className="break-words text-lg">
                      {resource.title}
                    </CardTitle>
                    <CardDescription>
                      {resource.classSection?.displayName ||
                        tenantResourceTargetLabels[resource.targetType] ||
                        resource.targetType}
                      {resource.classSubject?.subject?.name
                        ? ` · ${resource.classSubject.subject.name}`
                        : ""}
                    </CardDescription>
                  </div>
                </div>
                <Badge variant={resource.archived ? "outline" : "secondary"}>
                  {resource.archived
                    ? "Archived"
                    : tenantResourceTypeLabels[resource.type]}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <UsersRound className="h-3.5 w-3.5" />
                  {resource._count.audiences} assigned
                </span>
                <span>·</span>
                <span>
                  {completed} {acceptsResponse ? "responded" : "acknowledged"}
                </span>
                <span>·</span>
                <span>
                  Published {formatTenantResourceDate(resource.createdAt)}
                </span>
              </div>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-4">
              {resource.body ? (
                <p className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md bg-muted/30 p-3 text-sm">
                  {resource.body}
                </p>
              ) : null}
              {resource.attachmentUrl ? (
                <a
                  href={resource.attachmentUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 break-all text-sm text-primary underline-offset-4 hover:underline"
                >
                  Open attachment{" "}
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              ) : null}
              {acceptsResponse ? (
                <p className="text-sm">
                  <span className="font-medium">Deadline:</span>{" "}
                  {formatTenantResourceDate(resource.deadline)}
                </p>
              ) : null}
              <div className="mt-auto flex flex-wrap justify-end gap-2 border-t pt-4">
                {acceptsResponse ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="gap-2"
                    onClick={() => onHomework(resource)}
                  >
                    <ListChecks className="h-4 w-4" /> Track responses
                  </Button>
                ) : null}
                {!resource.archived ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="gap-2"
                      onClick={() => onAction(resource, "REMIND")}
                    >
                      <BellRing className="h-4 w-4" /> Remind pending
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      className="gap-2"
                      onClick={() => onAction(resource, "ARCHIVE")}
                    >
                      <Archive className="h-4 w-4" /> Archive
                    </Button>
                  </>
                ) : null}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default TenantResourceList;
