import { cn } from "@/lib/utils";
import { ArrowUpRight } from "lucide-react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";

const DashboardMetricCard = ({
  label,
  value,
  helper,
  icon: Icon,
  to,
  className,
}) => (
  <Link
    to={to}
    aria-label={`${label}: ${value}. ${helper}`}
    className={cn(
      "metric-line group flex min-h-32 flex-col justify-between border-l-2 p-4 transition hover:bg-primary/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5",
      className,
    )}
  >
    <div className="flex items-start justify-between gap-3">
      <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <ArrowUpRight
        className="size-4 text-muted-foreground transition group-hover:text-primary"
        aria-hidden="true"
      />
    </div>
    <div className="mt-4">
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-sm font-medium">{label}</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{helper}</p>
    </div>
  </Link>
);

DashboardMetricCard.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
  helper: PropTypes.string.isRequired,
  icon: PropTypes.elementType.isRequired,
  to: PropTypes.string.isRequired,
  className: PropTypes.string,
};

export default DashboardMetricCard;
