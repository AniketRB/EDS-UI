import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import { Eye, ShieldCheck } from "lucide-react";
import { useState } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useOutletContext,
} from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import { hasAnyTenantPermission } from "../utils/tenantContext.utils";
import TenantAuditFilters from "./components/TenantAuditFilters";
import TenantAuditPagination from "./components/TenantAuditPagination";
import TenantAuditSkeleton from "./components/TenantAuditSkeleton";
import TenantAuditTable from "./components/TenantAuditTable";
import { useTenantAudit } from "./hooks/useTenantAudit";
import { tenantAuditFilterDefaults } from "./schemas/tenantAudit.schemas";
import {
  getTenantAuditVisibility,
  normalizeTenantAuditPagination,
} from "./utils/tenantAudit.utils";

const DEFAULT_FILTERS = {
  page: 1,
  limit: 20,
  ...tenantAuditFilterDefaults,
};

const TenantAuditContent = () => {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const navigate = useNavigate();
  const location = useLocation();
  const query = useTenantAudit(filters);
  const items = Array.isArray(query.data?.items) ? query.data.items : [];
  const pagination = normalizeTenantAuditPagination(
    query.data?.pagination,
    filters,
  );
  const visibility = getTenantAuditVisibility(query.data?.visibility);
  const hasFilters =
    filters.action !== "ALL" ||
    Boolean(filters.entityType) ||
    Boolean(filters.from) ||
    Boolean(filters.to);

  if (query.isError && query.error?.response?.status === 403) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium text-primary">
          Sanitized accountability
        </p>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          Audit activity
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Inspect tenant activity using the scope and redacted snapshots
          returned by the authenticated API.
        </p>
      </div>

      {!query.isLoading && !query.isError ? (
        <Alert
          className={
            query.data?.visibility === "SCHOOL"
              ? "border-sky-200 bg-sky-50 text-sky-950"
              : "bg-muted/30"
          }
        >
          {query.data?.visibility === "SCHOOL" ? (
            <ShieldCheck className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
          <AlertTitle>{visibility.title}</AlertTitle>
          <AlertDescription>{visibility.description}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader className="space-y-4">
          <div>
            <CardTitle>Visible records</CardTitle>
            <CardDescription>
              {pagination.total}{" "}
              {pagination.total === 1 ? "audit record" : "audit records"} in the
              API-confirmed scope
            </CardDescription>
          </div>
          <TenantAuditFilters
            onApply={(values) =>
              setFilters((current) => ({ ...current, ...values, page: 1 }))
            }
            onClear={() => setFilters(DEFAULT_FILTERS)}
            canClear={hasFilters}
            isFetching={query.isFetching && !query.isLoading}
          />
        </CardHeader>
        <CardContent className="space-y-4">
          {query.isLoading ? <TenantAuditSkeleton /> : null}
          {query.isError ? (
            <TenantErrorState
              error={query.error}
              onRetry={query.refetch}
              title="Audit activity could not be loaded"
            />
          ) : null}
          {!query.isLoading && !query.isError ? (
            <>
              <TenantAuditTable
                items={items}
                hasFilters={hasFilters}
                onInspect={(item) =>
                  navigate(routes.TENANT.routes.auditDetail.getPath(item.id), {
                    state: {
                      returnTo: `${location.pathname}${location.search}`,
                    },
                  })
                }
              />
              <TenantAuditPagination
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

const TenantAudit = () => {
  const { tenantContext } = useOutletContext();
  const canView = hasAnyTenantPermission(tenantContext, [
    PERMISSIONS.VIEW_TENANT_AUDIT_SCHOOL,
    PERMISSIONS.VIEW_TENANT_AUDIT_OWN,
  ]);
  if (!canView) return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  return <TenantAuditContent />;
};

export default TenantAudit;
