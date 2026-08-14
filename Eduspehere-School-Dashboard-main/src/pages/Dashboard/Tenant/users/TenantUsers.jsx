/* eslint-disable react/prop-types */
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { useState } from "react";
import { Navigate, useOutletContext } from "react-router-dom";
import { routes } from "@/utils/app.constants";
import TenantErrorState from "../components/TenantErrorState";
import { hasTenantPermission } from "../utils/tenantContext.utils";
import BulkImportTenantUsersDialog from "./components/BulkImportTenantUsersDialog";
import InviteTenantUserDialog from "./components/InviteTenantUserDialog";
import TenantBulkImportNotice from "./components/TenantBulkImportNotice";
import TenantCredentialDeliveryNotice from "./components/TenantCredentialDeliveryNotice";
import TenantUsersFilters from "./components/TenantUsersFilters";
import TenantUsersPagination from "./components/TenantUsersPagination";
import TenantUsersSkeleton from "./components/TenantUsersSkeleton";
import TenantUsersTable from "./components/TenantUsersTable";
import OneTimeCredentialsDialog from "./components/OneTimeCredentialsDialog";
import RotateStudentCredentialDialog from "./components/RotateStudentCredentialDialog";
import StudentRosterDialog from "./components/StudentRosterDialog";
import {
  useIssueStudentCredentials,
  useTenantUsers,
} from "./hooks/useTenantUsers";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Tabs,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import { KeyRound } from "lucide-react";
import {
  getTenantInvitationKinds,
  normalizeTenantPagination,
} from "./utils/tenantUsers.utils";

const DEFAULT_FILTERS = {
  page: 1,
  limit: 20,
  search: "",
  kind: "ALL",
  status: "ALL",
};

const TenantUsersContent = ({ tenantContext, allowedKinds }) => {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [searchInput, setSearchInput] = useState("");
  const [deliveryPayload, setDeliveryPayload] = useState(null);
  const [bulkImportPayload, setBulkImportPayload] = useState(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [oneTimeCredentials, setOneTimeCredentials] = useState([]);
  const [issueError, setIssueError] = useState("");
  const [rotationStudent, setRotationStudent] = useState(null);
  const credentialMutation = useIssueStudentCredentials();
  const query = useTenantUsers(filters);
  const users = Array.isArray(query.data?.items) ? query.data.items : [];
  const pagination = normalizeTenantPagination(query.data?.pagination, filters);
  const hasFilters =
    Boolean(filters.search) ||
    filters.kind !== "ALL" ||
    filters.status !== "ALL";
  const audience =
    filters.kind === "STUDENT"
      ? "students"
      : filters.kind === "TEACHER"
        ? "teachers"
        : "everyone";

  const applySearch = () => {
    setFilters((current) => ({
      ...current,
      page: 1,
      search: searchInput.trim(),
    }));
  };

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, page: 1, [key]: value }));
  };

  const clearFilters = () => {
    setSearchInput("");
    setFilters(DEFAULT_FILTERS);
  };

  const toggleStudent = (studentId, checked) => {
    setSelectedStudentIds((current) =>
      checked
        ? [...new Set([...current, studentId])]
        : current.filter((id) => id !== studentId),
    );
  };

  const issueCredentials = async () => {
    setIssueError("");
    try {
      const response = await credentialMutation.mutateAsync(selectedStudentIds);
      const payload = response?.data ?? response;
      setOneTimeCredentials(payload?.credentials || []);
      setSelectedStudentIds([]);
    } catch (error) {
      setIssueError(
        error?.message || "Student credentials could not be generated",
      );
    }
  };

  return (
    <div className="space-y-6">
      <header className="tenant-page-intro">
        <div>
          <p className="tenant-eyebrow">The people who make the school</p>
          <h1>Students & staff</h1>
          <p>
            Begin with identity, then give each person only the access and tools
            their role needs.
          </p>
        </div>
      </header>

      <div className="flex flex-col gap-4 rounded-2xl border bg-background/85 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={audience}
          onValueChange={(value) =>
            updateFilter(
              "kind",
              value === "students"
                ? "STUDENT"
                : value === "teachers"
                  ? "TEACHER"
                  : "ALL",
            )
          }
        >
          <WorkspaceTabsList>
            <WorkspaceTabsTrigger value="students">
              Students
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger value="teachers">
              Teachers
            </WorkspaceTabsTrigger>
            <WorkspaceTabsTrigger value="everyone">
              Everyone
            </WorkspaceTabsTrigger>
          </WorkspaceTabsList>
        </Tabs>
        <div className="flex flex-wrap gap-2">
          {allowedKinds.includes("STUDENT") && audience !== "teachers" ? (
            <StudentRosterDialog onImported={setBulkImportPayload} />
          ) : null}
          {allowedKinds.includes("TEACHER") && audience !== "students" ? (
            <BulkImportTenantUsersDialog
              schoolName={tenantContext.school.name}
              allowedKinds={["TEACHER"]}
              onImported={setBulkImportPayload}
            />
          ) : null}
          {allowedKinds.some((kind) => kind !== "STUDENT") &&
          audience !== "students" ? (
            <InviteTenantUserDialog
              schoolName={tenantContext.school.name}
              allowedKinds={
                audience === "teachers"
                  ? ["TEACHER"]
                  : allowedKinds.filter((kind) => kind !== "STUDENT")
              }
              onInvited={setDeliveryPayload}
            />
          ) : null}
        </div>
      </div>

      <TenantCredentialDeliveryNotice
        payload={deliveryPayload}
        onDismiss={() => setDeliveryPayload(null)}
      />
      <TenantBulkImportNotice
        payload={bulkImportPayload}
        onDismiss={() => setBulkImportPayload(null)}
      />

      <Card className="overflow-hidden border-black/5 shadow-sm">
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>
              {audience === "students"
                ? "Student roster"
                : audience === "teachers"
                  ? "Teaching team"
                  : "School directory"}
            </CardTitle>
            <CardDescription>
              {pagination.total} {pagination.total === 1 ? "person" : "people"}{" "}
              in this view.
            </CardDescription>
          </div>
          {selectedStudentIds.length ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
              <p className="text-sm font-medium">
                {selectedStudentIds.length} credential-ready students selected
              </p>
              <Button
                size="sm"
                onClick={issueCredentials}
                disabled={credentialMutation.isPending}
              >
                <KeyRound className="h-4 w-4" />{" "}
                {credentialMutation.isPending
                  ? "Generating..."
                  : "Generate and print credentials"}
              </Button>
            </div>
          ) : null}
          {issueError ? (
            <Alert variant="destructive">
              <AlertDescription>{issueError}</AlertDescription>
            </Alert>
          ) : null}
          <TenantUsersFilters
            search={searchInput}
            kind={filters.kind}
            status={filters.status}
            onSearchChange={setSearchInput}
            onKindChange={(value) => updateFilter("kind", value)}
            onStatusChange={(value) => updateFilter("status", value)}
            onSubmit={applySearch}
            onClear={clearFilters}
            canClear={hasFilters || Boolean(searchInput)}
            isFetching={query.isFetching && !query.isLoading}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          {query.isLoading ? <TenantUsersSkeleton /> : null}
          {query.isError ? (
            <TenantErrorState
              error={query.error}
              onRetry={query.refetch}
              title="School users could not be loaded"
            />
          ) : null}
          {!query.isLoading && !query.isError ? (
            <>
              <TenantUsersTable
                users={users}
                hasFilters={hasFilters}
                selectedStudentIds={selectedStudentIds}
                onToggleStudent={toggleStudent}
                onRotateStudent={setRotationStudent}
              />
              <TenantUsersPagination
                pagination={pagination}
                onPageChange={(page) =>
                  setFilters((current) => ({ ...current, page }))
                }
                disabled={query.isFetching}
              />
            </>
          ) : null}
        </CardContent>
      </Card>
      <OneTimeCredentialsDialog
        credentials={oneTimeCredentials}
        schoolName={tenantContext.school.name}
        onClose={() => setOneTimeCredentials([])}
      />
      {rotationStudent ? (
        <RotateStudentCredentialDialog
          student={rotationStudent}
          onClose={() => setRotationStudent(null)}
          onRotated={setOneTimeCredentials}
        />
      ) : null}
    </div>
  );
};

const TenantUsers = () => {
  const { tenantContext } = useOutletContext();
  const allowedKinds = getTenantInvitationKinds(tenantContext.user.kind);
  const canManage =
    hasTenantPermission(tenantContext, PERMISSIONS.MANAGE_TENANT_USERS) &&
    allowedKinds.length > 0;

  if (!canManage) {
    return <Navigate to={routes.TENANT.routes.overview.path} replace />;
  }

  return (
    <TenantUsersContent
      tenantContext={tenantContext}
      allowedKinds={allowedKinds}
    />
  );
};

export default TenantUsers;
