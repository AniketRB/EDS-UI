import { Button } from "@/components/ui/button";
import { useViewingAs } from "@/hooks/useViewingAs";
import { selectUser } from "@/store/slices/auth.slice";
import { Eye, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";

const expiryFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const ViewingAsBanner = () => {
  const viewingAs = useViewingAs();
  const user = useSelector(selectUser);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!viewingAs.isActive) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [viewingAs.isActive]);

  if (!viewingAs.isActive) return null;

  const expiryTime = viewingAs.expiresAt
    ? Date.parse(viewingAs.expiresAt)
    : null;
  const remainingMinutes = expiryTime
    ? Math.max(0, Math.ceil((expiryTime - now) / 60000))
    : null;

  return (
    <aside
      className="sticky top-0 z-50 border-b border-amber-300 bg-amber-100 px-4 py-3 text-amber-950 shadow-sm"
      role="status"
      aria-live="polite"
      aria-label="Read-only Viewing As support preview"
    >
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <Eye className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Viewing as {user?.fullName || "student"} · read-only
            </p>
            <p className="mt-0.5 text-xs leading-5 text-amber-900">
              Student changes are disabled and the administrator session stays
              signed in.
              {expiryTime
                ? ` Preview expires ${expiryFormatter.format(
                    new Date(expiryTime),
                  )} (${remainingMinutes} minute${remainingMinutes === 1 ? "" : "s"} remaining).`
                : " Confirming the server expiry…"}
            </p>
            {viewingAs.endError ? (
              <p className="mt-1 text-xs font-medium text-red-800" role="alert">
                {viewingAs.endError}
              </p>
            ) : null}
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="shrink-0 border-amber-500 bg-white text-amber-950 hover:bg-amber-50"
          onClick={viewingAs.endPreview}
          disabled={viewingAs.isEnding}
        >
          <LogOut aria-hidden="true" />
          {viewingAs.isEnding ? "Ending preview..." : "End preview"}
        </Button>
      </div>
    </aside>
  );
};

export default ViewingAsBanner;
