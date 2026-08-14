/* eslint-disable react/prop-types */
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Library,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  useTenantSparkLibrary,
  useUpdateTenantSparkLibraryStatus,
} from "../hooks/useTenantSpark";
import TenantSparkLibraryEditDialog from "./TenantSparkLibraryEditDialog";
import TenantSparkLibraryGenerateDialog from "./TenantSparkLibraryGenerateDialog";
import TenantSparkLibraryImportDialog from "./TenantSparkLibraryImportDialog";
import TenantSparkLibraryScheduleDialog from "./TenantSparkLibraryScheduleDialog";

const statusBadge = {
  DRAFT: { label: "Draft", variant: "warning" },
  READY: { label: "Ready", variant: "success" },
  RETIRED: { label: "Retired", variant: "secondary" },
};
const sourceLabel = {
  MANUAL: "Manual",
  IMPORT: "Excel import",
  AI: "AI generated",
};

const TenantSparkLibrary = ({
  teacher,
  classes,
  onNotice,
  perClassEnabled,
}) => {
  const [filters, setFilters] = useState({
    page: 1,
    limit: 100,
    status: "ALL",
    type: "ALL",
    search: "",
  });
  const [searchDraft, setSearchDraft] = useState("");
  const [selectedById, setSelectedById] = useState({});
  const query = useTenantSparkLibrary(filters);
  const statusMutation = useUpdateTenantSparkLibraryStatus();
  const items = query.data?.items ?? [];
  const pagination = query.data?.pagination ?? {
    page: filters.page,
    totalPages: 1,
    total: 0,
    hasNext: false,
    hasPrevious: false,
  };
  const selectedItems = useMemo(
    () => Object.values(selectedById),
    [selectedById],
  );
  const selectedIds = selectedItems.map((item) => item.id);
  const selectedReadyCount = selectedItems.filter(
    (item) => item.status === "READY",
  ).length;
  const pageFullySelected =
    items.length > 0 && items.every((item) => selectedById[item.id]);

  const setFilter = (key, value) =>
    setFilters((current) => ({ ...current, [key]: value, page: 1 }));

  const toggleItem = (item, checked) =>
    setSelectedById((current) => {
      if (checked) return { ...current, [item.id]: item };
      const next = { ...current };
      delete next[item.id];
      return next;
    });

  const togglePage = (checked) =>
    setSelectedById((current) => {
      const next = { ...current };
      for (const item of items) {
        if (checked) next[item.id] = item;
        else delete next[item.id];
      }
      return next;
    });

  const changeStatus = async (status) => {
    const result = await statusMutation.mutateAsync({
      update: { itemIds: selectedIds, status },
    });
    setSelectedById({});
    onNotice({
      title: "Spark library updated",
      message: `${result.updatedCount} Sparks were marked ${status.toLowerCase()}.`,
    });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Library className="h-5 w-5" /> Spark Library
            </CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Import or generate reusable content, review it, then schedule it
              for an audience.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <TenantSparkLibraryImportDialog onCompleted={onNotice} />
            <TenantSparkLibraryGenerateDialog onCompleted={onNotice} />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="grid gap-3 sm:grid-cols-[1fr_150px_150px_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              setFilter("search", searchDraft);
            }}
          >
            <Input
              aria-label="Search Spark library"
              placeholder="Search prompts, categories, or grade bands"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />
            <Select
              value={filters.status}
              onValueChange={(value) => setFilter("status", value)}
            >
              <SelectTrigger aria-label="Filter by review status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="READY">Ready</SelectItem>
                <SelectItem value="RETIRED">Retired</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={filters.type}
              onValueChange={(value) => setFilter("type", value)}
            >
              <SelectTrigger aria-label="Filter by Spark format">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All formats</SelectItem>
                <SelectItem value="TEXT">Plain text</SelectItem>
                <SelectItem value="MCQ">MCQ</SelectItem>
              </SelectContent>
            </Select>
            <Button type="submit" variant="outline">
              Search
            </Button>
          </form>

          {selectedIds.length ? (
            <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm font-medium">
                  {selectedIds.length} selected
                </p>
                <p className="text-xs text-muted-foreground">
                  {selectedReadyCount} ready to bulk schedule
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={statusMutation.isPending}
                  onClick={() => changeStatus("DRAFT")}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Mark draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={statusMutation.isPending}
                  onClick={() => changeStatus("RETIRED")}
                >
                  <Archive className="h-3.5 w-3.5" /> Retire
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={statusMutation.isPending}
                  onClick={() => changeStatus("READY")}
                >
                  {statusMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Mark ready
                </Button>
                <TenantSparkLibraryScheduleDialog
                  selectedItems={selectedItems}
                  classes={classes}
                  teacher={teacher}
                  perClassEnabled={perClassEnabled}
                  triggerLabel={`Bulk schedule ${selectedReadyCount}`}
                  onCompleted={(notice) => {
                    setSelectedById({});
                    onNotice(notice);
                  }}
                />
              </div>
            </div>
          ) : null}

          {statusMutation.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {statusMutation.error?.response?.data?.message ||
                  "The selected Sparks could not be updated."}
              </AlertDescription>
            </Alert>
          ) : null}

          {query.isLoading ? (
            <div className="h-72 animate-pulse rounded-lg bg-muted" />
          ) : query.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                The Spark Library could not be loaded.{" "}
                <button
                  type="button"
                  className="font-semibold underline"
                  onClick={() => query.refetch()}
                >
                  Try again
                </button>
                .
              </AlertDescription>
            </Alert>
          ) : items.length ? (
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={pageFullySelected}
                        aria-label="Select all Sparks on this page"
                        onCheckedChange={togglePage}
                      />
                    </TableHead>
                    <TableHead>Prompt</TableHead>
                    <TableHead>Format</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Used</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => {
                    const badge = statusBadge[item.status] ?? statusBadge.DRAFT;
                    return (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Checkbox
                            checked={Boolean(selectedById[item.id])}
                            aria-label={`Select ${item.promptText}`}
                            onCheckedChange={(checked) =>
                              toggleItem(item, checked)
                            }
                          />
                        </TableCell>
                        <TableCell className="max-w-md">
                          <p className="font-medium">{item.promptText}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {[item.category, item.gradeBand]
                              .filter(Boolean)
                              .join(" · ") || "No category or grade band"}
                          </p>
                          {item.type === "MCQ" ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {item.options.join(" · ")}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          {item.type === "MCQ" ? "MCQ" : "Text"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </TableCell>
                        <TableCell>
                          {sourceLabel[item.source] ?? item.source}
                        </TableCell>
                        <TableCell>{item.usageCount}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            {item.status === "READY" ? (
                              <TenantSparkLibraryScheduleDialog
                                selectedItems={[item]}
                                classes={classes}
                                teacher={teacher}
                                perClassEnabled={perClassEnabled}
                                triggerLabel="Schedule"
                                triggerSize="sm"
                                onCompleted={onNotice}
                              />
                            ) : null}
                            <TenantSparkLibraryEditDialog
                              item={item}
                              onCompleted={onNotice}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed p-10 text-center">
              <Library className="mx-auto h-9 w-9 text-muted-foreground" />
              <p className="mt-3 font-medium">No library Sparks found</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Import an Excel template or generate draft suggestions with AI.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between text-sm">
            <p className="text-muted-foreground">
              {pagination.total} library Spark
              {pagination.total === 1 ? "" : "s"}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!pagination.hasPrevious}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page - 1,
                  }))
                }
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </Button>
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!pagination.hasNext}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    page: current.page + 1,
                  }))
                }
              >
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default TenantSparkLibrary;
