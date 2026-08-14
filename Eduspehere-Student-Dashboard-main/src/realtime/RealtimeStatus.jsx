import PropTypes from "prop-types";
import { Wifi, WifiOff } from "lucide-react";

const labels = {
  live: "Live",
  connecting: "Connecting",
  reconnecting: "Catching up",
  offline: "Offline",
  unavailable: "Refresh to update",
};

const RealtimeStatus = ({ status }) => {
  if (status === "paused") return null;
  const connected = status === "live";
  const Icon = connected ? Wifi : WifiOff;
  return (
    <span
      className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs sm:inline-flex ${
        connected
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-amber-200 bg-amber-50 text-amber-800"
      }`}
      title={
        connected
          ? "Updates appear automatically"
          : "Your workspace will catch up automatically"
      }
      role="status"
      aria-live="polite"
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {labels[status] ?? "Updating"}
    </span>
  );
};

RealtimeStatus.propTypes = {
  status: PropTypes.string.isRequired,
};

export default RealtimeStatus;
