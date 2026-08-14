/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { routes } from "@/utils/app.constants";
import { useParams } from "react-router-dom";
import ActorIdentityLink from "../components/ActorIdentityLink";
import TenantBackButton from "../components/TenantBackButton";
import TenantErrorState from "../components/TenantErrorState";
import { useTenantAuditDetail } from "./hooks/useTenantAudit";
import {
  defensivelyRedactAuditValue,
  formatTenantAuditDate,
} from "./utils/tenantAudit.utils";

const Snapshot = ({ title, value }) => (
  <section className="min-w-0 rounded-lg border p-4">
    <h3 className="text-sm font-semibold">{title}</h3>
    <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/40 p-3 text-xs">
      {JSON.stringify(defensivelyRedactAuditValue(value), null, 2)}
    </pre>
  </section>
);

const TenantAuditDetail = () => {
  const { auditId } = useParams();
  const query = useTenantAuditDetail(auditId);
  const item = query.data?.item;
  if (query.isLoading) {
    return <div className="h-96 animate-pulse rounded-xl bg-muted" />;
  }
  if (query.isError) {
    return (
      <TenantErrorState
        error={query.error}
        onRetry={query.refetch}
        title="Audit detail could not be loaded"
      />
    );
  }
  if (!item) return null;
  return (
    <div className="space-y-5">
      <div>
        <TenantBackButton fallbackPath={routes.TENANT.routes.audit.path} />
        <h1 className="mt-3 flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Audit detail <Badge variant="outline">{item.action}</Badge>
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {item.entityType} at {formatTenantAuditDate(item.createdAt)}. Details
          are backend-sanitized and defensively redacted again before rendering.
        </p>
      </div>
      <dl className="grid gap-4 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase text-muted-foreground">Entity ID</dt>
          <dd className="mt-1 break-all text-sm">{item.entityId}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase text-muted-foreground">Actor</dt>
          <dd className="mt-1 text-sm">
            {item.actor ? (
              <>
                <ActorIdentityLink
                  actor={{ ...item.actor, userId: item.actor.id }}
                  tenantScoped
                />{" "}
                · {item.actor.kind}
              </>
            ) : (
              "System or unavailable"
            )}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs uppercase text-muted-foreground">
            Audit source
          </dt>
          <dd className="mt-1 text-sm">
            {item.metadata?.source || "Not provided"}
          </dd>
        </div>
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <Snapshot title="Before" value={item.before} />
        <Snapshot title="After" value={item.after} />
      </div>
    </div>
  );
};

export default TenantAuditDetail;
