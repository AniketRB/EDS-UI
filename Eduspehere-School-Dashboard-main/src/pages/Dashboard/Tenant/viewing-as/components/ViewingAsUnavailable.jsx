/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EyeOff, Loader2, ShieldAlert } from "lucide-react";
import { useEndViewingAsAndReturn } from "../hooks/useTenantViewingAs";
import { getViewingAsErrorMessage } from "../utils/tenantViewingAs.utils";

const ViewingAsUnavailable = ({ session, error, reason }) => {
  const endSession = useEndViewingAsAndReturn(session);

  return (
    <main className="min-h-screen bg-muted/30 p-4 sm:p-8">
      <Card className="mx-auto max-w-2xl">
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-800">
            <EyeOff className="h-5 w-5" />
          </div>
          <CardTitle>Read-only preview is unavailable</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert className="border-amber-300 bg-amber-50 text-amber-950">
            <ShieldAlert className="h-4 w-4" />
            <AlertTitle>The administrator session is still preserved</AlertTitle>
            <AlertDescription>
              {reason || getViewingAsErrorMessage(error)} End this preview to return
              to the support workspace. No target write has been attempted.
            </AlertDescription>
          </Alert>
          <Button
            type="button"
            onClick={endSession.endAndReturn}
            disabled={endSession.isPending}
          >
            {endSession.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            End preview and return
          </Button>
        </CardContent>
      </Card>
    </main>
  );
};

export default ViewingAsUnavailable;
