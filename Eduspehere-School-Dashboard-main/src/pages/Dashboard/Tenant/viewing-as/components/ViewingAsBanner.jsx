/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Clock3, Eye, Loader2, ShieldAlert } from "lucide-react";
import { useEndViewingAsAndReturn, useViewingAsCountdown } from "../hooks/useTenantViewingAs";
import { formatViewingAsCountdown } from "../utils/tenantViewingAs.utils";

const ViewingAsBanner = ({ session, target }) => {
  const now = useViewingAsCountdown(session?.expiresAt);
  const countdown = formatViewingAsCountdown(session?.expiresAt, now);
  const endSession = useEndViewingAsAndReturn(session);
  const targetName = session?.target?.fullName || target?.fullName || "teacher";

  return (
    <section
      className="sticky top-16 z-10 border-b border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 shadow-sm"
      aria-label="Read-only Viewing As session"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-start gap-3">
          <div className="rounded-full bg-amber-200 p-2" aria-hidden="true">
            <Eye className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold">Viewing as {targetName}</p>
              <Badge className="border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-100">
                Read only
              </Badge>
            </div>
            <p className="mt-1 text-xs leading-5 text-amber-900">
              Your administrator session is preserved. Form controls are disabled and
              target-data writes are blocked before they leave this browser.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 lg:ml-auto">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-medium"
            aria-live="polite"
          >
            <Clock3 className="h-4 w-4" />
            {countdown.label}
          </span>
          {countdown.expired ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
              <ShieldAlert className="h-4 w-4" /> Preview access has expired
            </span>
          ) : null}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="border-amber-500 bg-white text-amber-950 hover:bg-amber-100"
            onClick={endSession.endAndReturn}
            disabled={endSession.isPending}
          >
            {endSession.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            End preview and return
          </Button>
        </div>
      </div>
    </section>
  );
};

export default ViewingAsBanner;
