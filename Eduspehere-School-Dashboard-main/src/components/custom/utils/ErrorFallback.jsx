/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { environmentVariables, routes } from "@/utils/app.constants";
import { AlertCircle } from "lucide-react";
import { useNavigate, useRouteError } from "react-router-dom";

const ErrorFallback = ({ error, resetErrorBoundary }) => {
  const navigate = useNavigate();
  const routeError = useRouteError();
  const actualError = routeError || error;
  const status = actualError?.status;
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
      <div className="w-full max-w-2xl space-y-6 rounded-2xl border bg-background p-8 text-center shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
          <AlertCircle className="h-9 w-9 text-destructive" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{status ? `Error ${status}` : "Something went wrong"}</h1>
          <p className="mt-3 text-muted-foreground">
            {status === 404
              ? "This EduSphere page is unavailable."
              : "EduSphere could not complete this view. Try again or return home."}
          </p>
        </div>
        {environmentVariables.ENV === "development" && actualError?.message ? (
          <pre className="max-h-40 overflow-auto rounded-lg bg-muted p-4 text-left text-xs text-destructive">
            {actualError.message}
          </pre>
        ) : null}
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Button type="button" onClick={() => { resetErrorBoundary?.(); window.location.reload(); }}>Try again</Button>
          <Button type="button" variant="outline" onClick={() => { resetErrorBoundary?.(); navigate(routes.CORE.path); }}>EduSphere home</Button>
        </div>
      </div>
    </main>
  );
};

export default ErrorFallback;
