/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { routes } from "@/utils/app.constants";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Link2,
  LockKeyhole,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import TenantErrorState from "../../components/TenantErrorState";
import { useTenantAchievementVerification } from "../../achievements/hooks/useTenantAchievements";
import { normalizeTenantAchievementPagination } from "../../achievements/utils/tenantAchievements.utils";
import { useTenantEchoFeed } from "../../echo/hooks/useTenantEcho";
import { normalizeTenantEchoPagination } from "../../echo/utils/tenantEcho.utils";
import {
  useTenantSparkModeration,
  useTenantSparkWallSelection,
} from "../../spark/hooks/useTenantSpark";
import {
  getTenantSparkMonday,
  normalizeTenantSparkPagination,
} from "../../spark/utils/tenantSpark.utils";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";

const Pager = ({ pagination, disabled, onPageChange }) => (
  <div className="flex items-center justify-between gap-3 border-t pt-3 text-sm">
    <span className="text-muted-foreground">{pagination.total} candidates</span>
    <div className="flex gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || !pagination.hasPrevious}
        onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || !pagination.hasNext}
        onClick={() => onPageChange(pagination.page + 1)}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  </div>
);

const CandidateButton = ({ selected, disabled, onClick }) => (
  <Button
    type="button"
    size="sm"
    variant={selected ? "default" : "outline"}
    className="gap-2"
    disabled={disabled}
    onClick={onClick}
  >
    {selected ? (
      <CheckCircle2 className="h-4 w-4" />
    ) : (
      <Link2 className="h-4 w-4" />
    )}
    {selected ? "Source selected" : "Use this source"}
  </Button>
);

const SparkSelectionPicker = ({ classes, value, onChange, disabled }) => {
  const [classSectionId, setClassSectionId] = useState(classes[0]?.id ?? "");
  const [weekStart, setWeekStart] = useState(getTenantSparkMonday);
  const query = useTenantSparkWallSelection(
    { classSectionId, weekStart },
    Boolean(classSectionId && weekStart),
  );
  const selection = query.data?.selection;
  const loading = query.isLoading || query.isPlaceholderData;

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="wall-spark-source-class"
            className="text-sm font-medium"
          >
            Class Teacher class
          </label>
          <Select
            value={classSectionId}
            disabled={disabled || query.isFetching}
            onValueChange={(next) => {
              setClassSectionId(next);
              onChange("");
            }}
          >
            <SelectTrigger id="wall-spark-source-class">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {classes.map((classSection) => (
                <SelectItem key={classSection.id} value={classSection.id}>
                  {getTenantTeachingClassLabel(classSection)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <label
            htmlFor="wall-spark-source-week"
            className="text-sm font-medium"
          >
            Week starting Monday
          </label>
          <Input
            id="wall-spark-source-week"
            type="date"
            value={weekStart}
            disabled={disabled || query.isFetching}
            onChange={(event) => {
              setWeekStart(event.target.value);
              onChange("");
            }}
          />
        </div>
      </div>
      {loading ? (
        <div className="h-28 animate-pulse rounded-md bg-muted" />
      ) : null}
      {query.isError ? (
        <TenantErrorState
          error={query.error}
          onRetry={query.refetch}
          title="Spark selection source could not be loaded"
        />
      ) : null}
      {!loading && !query.isError && selection?.namesRevealed ? (
        <div className="space-y-3 rounded-md bg-muted/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">Locked Spark selection</p>
            <Badge>{selection.responses.length} selected responses</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {selection.responses
              .map((item) => item.student.fullName)
              .join(", ")}
          </p>
          <CandidateButton
            selected={value === selection.id}
            disabled={disabled}
            onClick={() => onChange(selection.id)}
          />
        </div>
      ) : null}
      {!loading && !query.isError && !selection?.namesRevealed ? (
        <Alert>
          <LockKeyhole className="h-4 w-4" />
          <AlertTitle>No locked selection for this class-week</AlertTitle>
          <AlertDescription>
            Complete the identity-blind selection and final lock in the{" "}
            <Link
              className="font-medium underline"
              to={routes.TENANT.routes.spark.path}
            >
              Spark workspace
            </Link>
            .
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
};

const SparkResponsePicker = ({ classes, value, onChange, disabled }) => {
  const [filters, setFilters] = useState({
    page: 1,
    limit: 20,
    status: "APPROVED",
    classSectionId: "",
  });
  const query = useTenantSparkModeration(filters, true);
  const classIds = useMemo(
    () => new Set(classes.map((classSection) => classSection.id)),
    [classes],
  );
  const items = (query.data?.items ?? []).filter((item) =>
    classIds.has(item.classSection?.id),
  );
  const pagination = normalizeTenantSparkPagination(
    query.data?.pagination,
    filters,
  );
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <Select
        value={filters.status}
        disabled={disabled || query.isFetching}
        onValueChange={(status) =>
          setFilters((current) => ({ ...current, page: 1, status }))
        }
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="APPROVED">Included for selection</SelectItem>
          <SelectItem value="SELECTED_FOR_WALL">
            Locked weekly selections
          </SelectItem>
        </SelectContent>
      </Select>
      <Select
        value={filters.classSectionId || "ALL"}
        disabled={disabled || query.isFetching}
        onValueChange={(next) =>
          setFilters((current) => ({
            ...current,
            page: 1,
            classSectionId: next === "ALL" ? "" : next,
          }))
        }
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All mapped classes</SelectItem>
          {classes.map((classSection) => (
            <SelectItem key={classSection.id} value={classSection.id}>
              {getTenantTeachingClassLabel(classSection)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {query.isLoading ? (
        <div className="h-28 animate-pulse rounded-md bg-muted" />
      ) : null}
      {query.isError ? (
        <TenantErrorState
          error={query.error}
          onRetry={query.refetch}
          title="Spark response sources could not be loaded"
        />
      ) : null}
      {!query.isLoading && !query.isError ? (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="space-y-2 rounded-md border p-3">
              <div className="flex flex-wrap justify-between gap-2">
                <p className="font-medium">{item.student.fullName}</p>
                <Badge variant="secondary">{item.autoTag}</Badge>
              </div>
              <p className="text-sm">{item.text}</p>
              <CandidateButton
                selected={value === item.id}
                disabled={disabled || query.isFetching}
                onClick={() => onChange(item.id)}
              />
            </div>
          ))}
          {!items.length ? (
            <p className="text-sm text-muted-foreground">
              No approved Spark responses match.
            </p>
          ) : null}
        </div>
      ) : null}
      <Pager
        pagination={pagination}
        disabled={disabled || query.isFetching}
        onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
      />
    </div>
  );
};

const AchievementPicker = ({ classes, value, onChange, disabled }) => {
  const [filters, setFilters] = useState({
    page: 1,
    limit: 20,
    status: "VERIFIED",
    classSectionId: "",
  });
  const query = useTenantAchievementVerification(filters, true);
  const items = query.data?.items ?? [];
  const pagination = normalizeTenantAchievementPagination(
    query.data?.pagination,
    filters,
  );
  return (
    <div className="space-y-3 rounded-lg border p-3">
      <Select
        value={filters.classSectionId || "ALL"}
        disabled={disabled || query.isFetching}
        onValueChange={(next) =>
          setFilters((current) => ({
            ...current,
            page: 1,
            classSectionId: next === "ALL" ? "" : next,
          }))
        }
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All Class Teacher classes</SelectItem>
          {classes.map((classSection) => (
            <SelectItem key={classSection.id} value={classSection.id}>
              {getTenantTeachingClassLabel(classSection)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {query.isLoading ? (
        <div className="h-28 animate-pulse rounded-md bg-muted" />
      ) : null}
      {query.isError ? (
        <TenantErrorState
          error={query.error}
          onRetry={query.refetch}
          title="Verified achievement sources could not be loaded"
        />
      ) : null}
      {!query.isLoading && !query.isError ? (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="space-y-2 rounded-md border p-3">
              <p className="font-medium">{item.title}</p>
              <p className="text-sm text-muted-foreground">
                {item.student.fullName} · {item.classSection?.displayName}
              </p>
              <CandidateButton
                selected={value === item.id}
                disabled={disabled}
                onClick={() => onChange(item.id)}
              />
            </div>
          ))}
          {!items.length ? (
            <p className="text-sm text-muted-foreground">
              No verified achievements match.
            </p>
          ) : null}
        </div>
      ) : null}
      <Pager
        pagination={pagination}
        disabled={disabled || query.isFetching}
        onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
      />
    </div>
  );
};

const EchoPicker = ({ value, onChange, disabled }) => {
  const [filters, setFilters] = useState({ page: 1, limit: 20 });
  const query = useTenantEchoFeed(filters);
  const items = query.data?.items ?? [];
  const pagination = normalizeTenantEchoPagination(
    query.data?.pagination,
    filters,
  );
  return (
    <div className="space-y-3 rounded-lg border p-3">
      {query.isLoading ? (
        <div className="h-28 animate-pulse rounded-md bg-muted" />
      ) : null}
      {query.isError ? (
        <TenantErrorState
          error={query.error}
          onRetry={query.refetch}
          title="School Echo sources could not be loaded"
        />
      ) : null}
      {!query.isLoading && !query.isError ? (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="space-y-2 rounded-md border p-3">
              <p className="font-medium">{item.student.fullName}</p>
              <p className="text-sm">{item.text}</p>
              <CandidateButton
                selected={value === item.id}
                disabled={disabled}
                onClick={() => onChange(item.id)}
              />
            </div>
          ))}
          {!items.length ? (
            <p className="text-sm text-muted-foreground">
              No approved school-wide Echoes match.
            </p>
          ) : null}
        </div>
      ) : null}
      <Pager
        pagination={pagination}
        disabled={disabled || query.isFetching}
        onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
      />
    </div>
  );
};

const TenantWallSourcePicker = ({
  contentType,
  value,
  onChange,
  mappedClasses,
  classTeacherClasses,
  disabled,
}) => {
  if (contentType === "SPARK_PICK") {
    return (
      <SparkSelectionPicker
        classes={classTeacherClasses}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    );
  }
  if (contentType === "ASK_A_RESPONSE") {
    return (
      <SparkResponsePicker
        classes={mappedClasses}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    );
  }
  if (contentType === "ACHIEVEMENT") {
    return (
      <AchievementPicker
        classes={classTeacherClasses}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    );
  }
  if (contentType === "ECHO_HIGHLIGHT") {
    return <EchoPicker value={value} onChange={onChange} disabled={disabled} />;
  }
  return (
    <Alert variant="destructive">
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>This post type is not available</AlertTitle>
      <AlertDescription>
        Choose a different type of School Wall post.
      </AlertDescription>
    </Alert>
  );
};

export default TenantWallSourcePicker;
