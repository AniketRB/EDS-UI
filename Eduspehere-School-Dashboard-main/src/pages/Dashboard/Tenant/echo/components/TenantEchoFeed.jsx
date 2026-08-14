/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ChevronLeft,
  ChevronRight,
  MessageCircleHeart,
  MessageSquareQuote,
} from "lucide-react";
import { formatTenantEchoDate } from "../utils/tenantEcho.utils";
import ActorIdentityLink from "../../components/ActorIdentityLink";

const TenantEchoFeed = ({
  items,
  pagination,
  onPageChange,
  disabled,
  scope = "school",
}) => {
  if (!items.length) {
    return (
      <div className="rounded-lg border border-dashed p-10 text-center">
        <MessageCircleHeart className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
        <p className="font-medium">No approved Echoes yet</p>
        <p className="text-sm text-muted-foreground">
          {scope === "class"
            ? "Class Teacher-approved reflections from your associated classes appear here."
            : "Only Principal- or School Admin-approved reflections appear in this logged-in school wall."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-2">
        {items.map((echo) => (
          <Card key={echo.id}>
            <CardContent className="space-y-4 p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-semibold">
                    <ActorIdentityLink
                      actor={echo.student}
                      tenantScoped
                      relationshipScoped
                    />
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {echo.classSection?.displayName || "School class"} ·
                    Published {formatTenantEchoDate(echo.moderatedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">
                    {scope === "class" ? "Class Echo" : "School Echo"}
                  </Badge>
                  {echo.conductBonus > 0 ? (
                    <Badge>+{echo.conductBonus} Conduct</Badge>
                  ) : null}
                </div>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {echo.text}
              </p>
              {echo.remark ? (
                <div className="rounded-lg border bg-muted/30 p-3">
                  <div className="mb-1 flex items-center gap-2 text-sm font-medium">
                    <MessageSquareQuote className="h-4 w-4" /> Class Teacher
                    remark
                  </div>
                  <p className="whitespace-pre-wrap text-sm">
                    {echo.remark.text}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <ActorIdentityLink actor={echo.remark.teacher} tenantScoped>
                      {echo.remark.teacher?.fullName || "Class Teacher"}
                    </ActorIdentityLink>
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm text-muted-foreground">
          Page {pagination.page} of {pagination.totalPages} · {pagination.total}{" "}
          approved reflection{pagination.total === 1 ? "" : "s"}
        </span>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || !pagination.hasPrevious}
            onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
          >
            <ChevronLeft className="mr-1 h-4 w-4" /> Previous
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || !pagination.hasNext}
            onClick={() => onPageChange(pagination.page + 1)}
          >
            Next <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};

export default TenantEchoFeed;
