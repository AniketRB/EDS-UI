import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import CreateSchoolDialog from "./components/CreateSchoolDialog";
import CreateDemoSchoolDialog from "./demo/components/CreateDemoSchoolDialog";
import SchoolErrorState from "./components/SchoolErrorState";
import SchoolRegistryFilters from "./components/SchoolRegistryFilters";
import SchoolRegistrySkeleton from "./components/SchoolRegistrySkeleton";
import SchoolsPagination from "./components/SchoolsPagination";
import SchoolsTable from "./components/SchoolsTable";
import SystemAdminSchoolsHeader from "./components/SystemAdminSchoolsHeader";
import { useSystemAdminSchools } from "./hooks/useSystemAdminSchools";
import { routes } from "@/utils/app.constants";
import { useNavigate } from "react-router-dom";
import { getSchoolId, normalizePagination } from "./utils/school.utils";

const DEFAULT_FILTERS = {
  page: 1,
  limit: 10,
  search: "",
  status: "ALL",
};

const SystemAdminSchools = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [searchInput, setSearchInput] = useState("");
  const query = useSystemAdminSchools(filters);

  const schools = Array.isArray(query.data?.items) ? query.data.items : [];
  const pagination = normalizePagination(query.data?.pagination, filters);

  const openSchool = (school, state) => {
    const schoolId = getSchoolId(school);
    if (!schoolId) return;
    navigate(
      routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes.overview.getPath(
        schoolId
      ),
      state ? { state } : undefined
    );
  };

  const handleCreated = (payload) => openSchool(payload?.school);
  const handleDemoCreated = (payload) =>
    openSchool(payload?.school, { demoProvisioning: payload });

  const handleSearch = () => {
    setFilters((current) => ({
      ...current,
      page: 1,
      search: searchInput.trim(),
    }));
  };

  const handleStatusChange = (status) => {
    setFilters((current) => ({ ...current, page: 1, status }));
  };

  const clearFilters = () => {
    setSearchInput("");
    setFilters(DEFAULT_FILTERS);
  };

  return (
    <div className="space-y-5">
      <SystemAdminSchoolsHeader total={pagination.total}>
        <div className="flex flex-col gap-2 sm:flex-row">
          <CreateDemoSchoolDialog onCreated={handleDemoCreated} />
          <CreateSchoolDialog onCreated={handleCreated} />
        </div>
      </SystemAdminSchoolsHeader>

      <Card>
        <CardHeader className="space-y-4">
          <CardTitle>Tenant Registry</CardTitle>
          <SchoolRegistryFilters
            search={searchInput}
            status={filters.status}
            onSearchChange={setSearchInput}
            onStatusChange={handleStatusChange}
            onSubmit={handleSearch}
            onClear={clearFilters}
            canClear={Boolean(filters.search) || filters.status !== "ALL"}
            isFetching={query.isFetching && !query.isLoading}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          {query.isLoading ? <SchoolRegistrySkeleton /> : null}

          {query.isError ? (
            <SchoolErrorState error={query.error} onRetry={query.refetch} />
          ) : null}

          {!query.isLoading && !query.isError ? (
            <>
              <SchoolsTable schools={schools} onOpenSchool={openSchool} />
              <SchoolsPagination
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
    </div>
  );
};

export default SystemAdminSchools;
