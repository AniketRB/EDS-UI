/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
} from "lucide-react";
import { useMemo, useState } from "react";
import TenantErrorState from "../../components/TenantErrorState";
import TenantTimetableArchiveDialog from "./components/TenantTimetableArchiveDialog";
import TenantTimetablePeriodForm from "./components/TenantTimetablePeriodForm";
import TenantTimetablePeriodList from "./components/TenantTimetablePeriodList";
import { useTenantTimetablePeriods } from "./hooks/useTenantTimetable";
import {
  getCurrentTimetableClasses,
  normalizeTenantTimetablePagination,
} from "./utils/tenantTimetable.utils";

const initialFilters = { page: 1, limit: 100, state: "ACTIVE" };

const TenantTimetableManager = ({ setup, disabled }) => {
  const [filters, setFilters] = useState(initialFilters);
  const [notice, setNotice] = useState(null);
  const [archivePeriod, setArchivePeriod] = useState(null);
  const query = useTenantTimetablePeriods(filters);
  const classes = useMemo(() => getCurrentTimetableClasses(setup), [setup]);
  const items = Array.isArray(query.data?.items) ? query.data.items : [];
  const pagination = normalizeTenantTimetablePagination(
    query.data?.pagination,
    filters,
  );

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle>6. Regular weekly timetable</CardTitle>
            <CardDescription>
              Configure recurring Monday–Saturday class periods from current
              Subject Teacher mappings. Archive replacements instead of deleting
              history.
            </CardDescription>
          </div>
          <Badge variant="outline">
            {pagination.total} {filters.state.toLowerCase()} period
            {pagination.total === 1 ? "" : "s"}
          </Badge>
        </div>
        {disabled ? (
          <Alert>
            <LockKeyhole className="h-4 w-4" />
            <AlertTitle>Timetable management is read-only</AlertTitle>
            <AlertDescription>
              Existing history remains visible, but this school or support
              session cannot create or archive periods.
            </AlertDescription>
          </Alert>
        ) : null}
        {notice ? (
          <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>{notice.title}</AlertTitle>
            <AlertDescription>{notice.message}</AlertDescription>
          </Alert>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-6">
        <section
          className="rounded-lg border p-4"
          aria-labelledby="tenant-timetable-create"
        >
          <h2 id="tenant-timetable-create" className="mb-4 font-semibold">
            Add a regular period
          </h2>
          <TenantTimetablePeriodForm
            classes={classes}
            disabled={disabled}
            onCreated={setNotice}
          />
        </section>

        <section className="space-y-4" aria-labelledby="tenant-timetable-list">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="tenant-timetable-list" className="font-semibold">
                Timetable lifecycle
              </h2>
              <p className="text-sm text-muted-foreground">
                Active periods appear in teacher Planner. Archived periods
                remain audit-visible history.
              </p>
            </div>
            <div className="w-full space-y-2 sm:w-48">
              <label
                htmlFor="tenant-timetable-state"
                className="text-sm font-medium"
              >
                Lifecycle state
              </label>
              <Select
                value={filters.state}
                onValueChange={(state) =>
                  setFilters((current) => ({ ...current, state, page: 1 }))
                }
              >
                <SelectTrigger id="tenant-timetable-state">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                  <SelectItem value="ALL">All history</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {query.isLoading ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="h-44 animate-pulse rounded-lg bg-muted"
                />
              ))}
            </div>
          ) : null}
          {query.isError ? (
            <TenantErrorState
              error={query.error}
              onRetry={query.refetch}
              title="Regular timetable could not be loaded"
            />
          ) : null}
          {!query.isLoading && !query.isError ? (
            <TenantTimetablePeriodList
              items={items}
              disabled={disabled}
              onArchive={setArchivePeriod}
            />
          ) : null}

          <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={query.isFetching || !pagination.hasPrevious}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: Math.max(1, current.page - 1),
                  }))
                }
              >
                <ChevronLeft className="mr-1 h-4 w-4" /> Previous
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={query.isFetching || !pagination.hasNext}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page + 1,
                  }))
                }
              >
                Next <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>
      </CardContent>

      <TenantTimetableArchiveDialog
        period={archivePeriod}
        onOpenChange={(open) => {
          if (!open) setArchivePeriod(null);
        }}
        onArchived={(nextNotice) => {
          setNotice(nextNotice);
          setArchivePeriod(null);
        }}
      />
    </Card>
  );
};

export default TenantTimetableManager;
