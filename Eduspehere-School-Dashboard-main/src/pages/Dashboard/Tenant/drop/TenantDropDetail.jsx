/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { routes } from "@/utils/app.constants";
import { Separator } from "@/components/ui/separator";
import { LockKeyhole, ShieldAlert } from "lucide-react";
import { useParams } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import TenantBackButton from "../components/TenantBackButton";
import {
  useTenantDropSubmission,
  useUpdateTenantDrop,
} from "./hooks/useTenantDrop";
import {
  formatTenantDropDate,
  formatTenantDropRoute,
  getTenantDropTransitions,
} from "./utils/tenantDrop.utils";
import DropTransitionForm from "./components/DropTransitionForm";
import TenantDropStatusBadge from "./components/TenantDropStatusBadge";

const Detail = ({ label, children }) => (
  <div>
    <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
      {label}
    </dt>
    <dd className="mt-1 text-sm">{children || "Not recorded"}</dd>
  </div>
);

const TenantDropDetail = () => {
  const { submissionId } = useParams();
  const query = useTenantDropSubmission(submissionId);
  const mutation = useUpdateTenantDrop();
  const submission = query.data;

  if (query.isLoading) {
    return <div className="h-96 animate-pulse rounded-xl bg-muted" />;
  }
  if (query.isError) {
    return (
      <TenantErrorState
        error={query.error}
        onRetry={query.refetch}
        title="Private Drop review could not be loaded"
      />
    );
  }
  if (!submission) return null;

  const transitions = getTenantDropTransitions(submission.status);
  const routedTo = Array.isArray(submission.routedTo)
    ? submission.routedTo
    : [];

  const updateSubmission = async (update) => {
    await mutation.mutateAsync({
      submissionId: submission.id,
      update,
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <TenantBackButton fallbackPath={routes.TENANT.routes.drop.path} />
        <h1 className="mt-3 flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Private Drop review
          <TenantDropStatusBadge status={submission.status} />
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Authorized school administration view. Source content must remain
          inside this review workflow.
        </p>
      </div>

      <dl className="grid gap-4 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2">
        <Detail label="Category">
          <span className="font-medium">
            {submission.category?.label || "Uncategorized"}
          </span>
          <span className="ml-2 text-muted-foreground">
            {submission.category?.slug || ""}
          </span>
        </Detail>
        <Detail label="Received">
          {formatTenantDropDate(submission.createdAt)}
        </Detail>
        <Detail label="Last updated">
          {formatTenantDropDate(submission.updatedAt)}
        </Detail>
        <Detail label="Addressed at">
          {formatTenantDropDate(submission.addressedAt)}
        </Detail>
        <div className="sm:col-span-2">
          <Detail label="Routed to">
            <span className="flex flex-wrap gap-1">
              {routedTo.length ? (
                routedTo.map((route) => (
                  <Badge key={route} variant="secondary">
                    {formatTenantDropRoute(route)}
                  </Badge>
                ))
              ) : (
                <span>School administration</span>
              )}
            </span>
          </Detail>
        </div>
      </dl>

      <section className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-4">
        <div className="flex items-center gap-2 text-amber-950">
          <ShieldAlert className="h-4 w-4" />
          <h3 className="font-semibold">Anonymous source — restricted</h3>
        </div>
        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
          {submission.text}
        </p>
        <p className="text-xs text-amber-900">
          Do not copy this source into public notes, URLs, external messages, or
          client-side logs.
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border p-4">
          <div className="flex items-center gap-2">
            <LockKeyhole className="h-4 w-4" />
            <h3 className="font-semibold">Internal notes (private)</h3>
          </div>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">
            {submission.internalNotes || "No private notes have been recorded."}
          </p>
        </section>
        <section className="rounded-lg border p-4">
          <h3 className="font-semibold">Public accountability note</h3>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">
            {submission.addressedPublicNote ||
              "No public note has been published."}
          </p>
        </section>
      </div>

      <Separator />

      {transitions.length ? (
        <DropTransitionForm
          key={`${submission.id}:${submission.status}`}
          submission={submission}
          onConfirm={updateSubmission}
          onResetError={mutation.reset}
          isPending={mutation.isPending}
          error={mutation.error}
        />
      ) : (
        <Alert>
          <LockKeyhole className="h-4 w-4" />
          <AlertTitle>Archived submission</AlertTitle>
          <AlertDescription>
            This submission is closed and cannot be changed again.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
};

export default TenantDropDetail;
