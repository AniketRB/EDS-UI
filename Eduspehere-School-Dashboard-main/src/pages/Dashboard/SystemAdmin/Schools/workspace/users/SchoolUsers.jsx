import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tabs,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/ui/tabs";
import {
  Crown,
  GraduationCap,
  ShieldCheck,
  UserRoundCog,
  UsersRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import SchoolErrorState from "../../components/SchoolErrorState";
import SchoolsPagination from "../../components/SchoolsPagination";
import { normalizePagination } from "../../utils/school.utils";
import CredentialDeliveryNotice from "./components/CredentialDeliveryNotice";
import InviteSchoolUserDialog from "./components/InviteSchoolUserDialog";
import SchoolUsersFilters from "./components/SchoolUsersFilters";
import SchoolUsersSkeleton from "./components/SchoolUsersSkeleton";
import SchoolUsersTable from "./components/SchoolUsersTable";
import { useSchoolUsers } from "./hooks/useSchoolUsers";
import {
  normalizeSchoolUserDirectoryKind,
  schoolUserDirectoryCopy,
  schoolUserStatuses,
} from "./utils/schoolUsers.utils";

const DIRECTORY_TABS = [
  { kind: "PRINCIPAL", icon: Crown },
  { kind: "SCHOOL_ADMIN", icon: ShieldCheck },
  { kind: "TEACHER", icon: GraduationCap },
  { kind: "STUDENT", icon: UsersRound },
];

const positivePage = (value) => {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
};

const SchoolUsers = () => {
  const { school, schoolId } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeKind = normalizeSchoolUserDirectoryKind(searchParams.get("kind"));
  const requestedStatus = searchParams.get("status") || "ALL";
  const status = schoolUserStatuses.includes(requestedStatus)
    ? requestedStatus
    : "ALL";
  const appliedSearch = searchParams.get("search") || "";
  const [searchInput, setSearchInput] = useState(appliedSearch);
  const [deliveryPayload, setDeliveryPayload] = useState(null);
  const filters = {
    page: positivePage(searchParams.get("page")),
    limit: 10,
    search: appliedSearch,
    kind: activeKind,
    status,
  };
  const query = useSchoolUsers(schoolId, filters);
  const users = Array.isArray(query.data?.items) ? query.data.items : [];
  const pagination = normalizePagination(query.data?.pagination, filters);
  const workspace = schoolUserDirectoryCopy[activeKind];
  const hasFilters = Boolean(filters.search) || filters.status !== "ALL";

  useEffect(() => {
    setSearchInput(appliedSearch);
  }, [appliedSearch]);

  const updateParams = (updates, { replace = true } = {}) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (
        value === undefined ||
        value === null ||
        value === "" ||
        value === "ALL"
      ) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });
    setSearchParams(next, { replace });
  };

  const applySearch = () => {
    updateParams({ page: 1, search: searchInput.trim() });
  };

  const clearFilters = () => {
    setSearchInput("");
    const next = new URLSearchParams(searchParams);
    next.delete("search");
    next.delete("status");
    next.delete("page");
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="min-w-0 space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl">
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            People and access
          </p>
          <h2 className="text-2xl font-semibold tracking-tight">
            School directory
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse each community separately and keep leadership invitations
            distinct from school-managed teacher and student accounts.
          </p>
        </div>
        <InviteSchoolUserDialog
          schoolId={schoolId}
          schoolName={school.name}
          onInvited={setDeliveryPayload}
        />
      </header>

      <CredentialDeliveryNotice
        payload={deliveryPayload}
        onDismiss={() => setDeliveryPayload(null)}
      />

      <Tabs
        value={activeKind}
        onValueChange={(kind) =>
          updateParams({ kind, page: 1 }, { replace: false })
        }
      >
        <WorkspaceTabsList aria-label="School user directory">
          {DIRECTORY_TABS.map(({ kind, icon: Icon }) => (
            <WorkspaceTabsTrigger key={kind} value={kind} icon={<Icon />}>
              {schoolUserDirectoryCopy[kind].tab}
            </WorkspaceTabsTrigger>
          ))}
        </WorkspaceTabsList>
      </Tabs>

      <Card className="overflow-hidden border-black/5 shadow-sm">
        <CardHeader className="space-y-5 border-b bg-muted/15">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="rounded-xl border bg-background p-2.5 text-primary shadow-sm">
                <UserRoundCog className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <CardTitle>{workspace.title}</CardTitle>
                <CardDescription className="mt-1">
                  {workspace.description}
                </CardDescription>
              </div>
            </div>
            <Badge variant="secondary" className="w-fit shrink-0 px-3 py-1">
              {pagination.total} {pagination.total === 1 ? "person" : "people"}
            </Badge>
          </div>

          <SchoolUsersFilters
            search={searchInput}
            status={filters.status}
            audienceLabel={workspace.tab}
            onSearchChange={setSearchInput}
            onStatusChange={(value) => updateParams({ status: value, page: 1 })}
            onSubmit={applySearch}
            onClear={clearFilters}
            canClear={hasFilters || searchInput !== appliedSearch}
            isFetching={query.isFetching && !query.isLoading}
          />
        </CardHeader>
        <CardContent className="space-y-4 p-4 sm:p-5">
          {query.isLoading ? <SchoolUsersSkeleton /> : null}

          {query.isError ? (
            <SchoolErrorState
              error={query.error}
              onRetry={query.refetch}
              title={`${workspace.tab} could not be loaded`}
            />
          ) : null}

          {!query.isLoading && !query.isError ? (
            <>
              <SchoolUsersTable
                users={users}
                hasFilters={hasFilters}
                workspace={workspace}
              />
              <SchoolsPagination
                pagination={pagination}
                onPageChange={(page) => updateParams({ page })}
                disabled={query.isFetching}
              />
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
};

export default SchoolUsers;
