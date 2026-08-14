/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMemo, useState } from "react";
import TenantErrorState from "../../components/TenantErrorState";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import { useTenantEchoClassFeed } from "../hooks/useTenantEcho";
import { normalizeTenantEchoPagination } from "../utils/tenantEcho.utils";
import TenantEchoFeed from "./TenantEchoFeed";

const DEFAULT_FILTERS = { page: 1, limit: 20, classSectionId: "" };

const TenantEchoClassFeed = ({ classes }) => {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const query = useTenantEchoClassFeed(filters, true);
  const items = useMemo(
    () => (Array.isArray(query.data?.items) ? query.data.items : []),
    [query.data?.items],
  );
  const pagination = normalizeTenantEchoPagination(
    query.data?.pagination,
    filters,
  );

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>Your class walls</CardTitle>
            <CardDescription>
              Reflections approved by the Class Teacher are visible to teachers
              associated with that class. School-wide publication is a separate
              Principal or School Admin approval.
            </CardDescription>
          </div>
          <Badge variant="outline">{pagination.total} class-approved</Badge>
        </div>
        <div className="max-w-sm space-y-1">
          <label
            htmlFor="echo-class-wall-filter"
            className="text-sm font-medium"
          >
            Associated class
          </label>
          <Select
            value={filters.classSectionId || "ALL"}
            disabled={query.isFetching || !classes.length}
            onValueChange={(value) =>
              setFilters((current) => ({
                ...current,
                page: 1,
                classSectionId: value === "ALL" ? "" : value,
              }))
            }
          >
            <SelectTrigger id="echo-class-wall-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All associated classes</SelectItem>
              {classes.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {getTenantTeachingClassLabel(item)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {query.isLoading ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {[0, 1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-56 animate-pulse rounded-lg bg-muted"
              />
            ))}
          </div>
        ) : null}
        {query.isError ? (
          <TenantErrorState
            error={query.error}
            onRetry={query.refetch}
            title="Class Echo walls could not be loaded"
          />
        ) : null}
        {!query.isLoading && !query.isError ? (
          <TenantEchoFeed
            items={items}
            pagination={pagination}
            disabled={query.isFetching}
            scope="class"
            onPageChange={(page) =>
              setFilters((current) => ({ ...current, page }))
            }
          />
        ) : null}
      </CardContent>
    </Card>
  );
};

export default TenantEchoClassFeed;
