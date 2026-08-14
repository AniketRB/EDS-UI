/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock3, ExternalLink, Loader2, MonitorSmartphone } from "lucide-react";
import { useEndViewingAsAndReturn, useViewingAsCountdown } from "../hooks/useTenantViewingAs";
import {
  formatViewingAsCountdown,
  getViewingAsTargetProfileSummary,
} from "../utils/tenantViewingAs.utils";

const ViewingAsActiveSession = ({ session, launchUrl, onLaunch }) => {
  const now = useViewingAsCountdown(session?.expiresAt);
  const countdown = formatViewingAsCountdown(session?.expiresAt, now);
  const endSession = useEndViewingAsAndReturn(session, { managed: true });
  if (!session?.target) return null;

  return (
    <Card className="border-sky-300 bg-sky-50/60">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>Active student preview</CardTitle>
          <Badge variant="outline" className="border-sky-300 bg-white">
            Read only
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="rounded-full bg-sky-100 p-2 text-sky-800">
            <MonitorSmartphone className="h-5 w-5" />
          </div>
          <div>
            <p className="font-semibold">{session.target.fullName}</p>
            <p className="text-sm text-muted-foreground">
              {getViewingAsTargetProfileSummary(session.target)}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium sm:ml-auto">
            <Clock3 className="h-4 w-4" /> {countdown.label}
          </span>
        </div>
        <Alert className="border-sky-200 bg-white/80">
          <MonitorSmartphone className="h-4 w-4" />
          <AlertTitle>The staff tab remains in administrator mode</AlertTitle>
          <AlertDescription>
            The one-time session parameter was sent to the configured student app.
            End the session here when support verification is complete.
          </AlertDescription>
        </Alert>
        {launchUrl ? (
          <Alert className="border-amber-300 bg-amber-50 text-amber-950">
            <ExternalLink className="h-4 w-4" />
            <AlertTitle>The browser blocked the new tab</AlertTitle>
            <AlertDescription className="mt-2">
              <Button asChild size="sm" variant="outline">
                <a
                  href={launchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onLaunch}
                >
                  Open student preview once
                </a>
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
        <Button
          type="button"
          variant="outline"
          onClick={endSession.endAndReturn}
          disabled={endSession.isPending}
        >
          {endSession.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : null}
          End student preview
        </Button>
      </CardContent>
    </Card>
  );
};

export default ViewingAsActiveSession;
