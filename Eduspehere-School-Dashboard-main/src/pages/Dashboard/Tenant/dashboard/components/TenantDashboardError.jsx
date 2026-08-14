/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertCircle, RefreshCw } from "lucide-react";
import { getTenantDashboardErrorMessage } from "../utils/tenantDashboard.utils";

const TenantDashboardError = ({ error, onRetry }) => (
  <Alert variant="destructive">
    <AlertCircle className="h-4 w-4" />
    <AlertTitle>Live dashboard data is unavailable</AlertTitle>
    <AlertDescription className="space-y-3">
      <p>{getTenantDashboardErrorMessage(error)}</p>
      <Button type="button" size="sm" variant="outline" onClick={onRetry}>
        <RefreshCw className="mr-2 h-4 w-4" /> Try again
      </Button>
    </AlertDescription>
  </Alert>
);

export default TenantDashboardError;
