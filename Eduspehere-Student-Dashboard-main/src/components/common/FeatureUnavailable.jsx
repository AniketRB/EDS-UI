import { Button } from "@/components/ui/button";
import { useSchoolContext } from "@/hooks/useSchoolContext";
import { routes } from "@/utils/nav.constant";
import { CircleOff } from "lucide-react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";

const availabilityCopy = {
  "feature-disabled":
    "Your school has not enabled this feature for the student portal.",
  "permission-denied":
    "This feature is not available to your student account.",
  "api-unavailable":
    "This feature is not available yet. No legacy or placeholder data will be shown.",
};

const FeatureUnavailable = ({ capabilityKey, title, message }) => {
  const { capability } = useSchoolContext();
  const state = capabilityKey ? capability(capabilityKey) : null;
  const featureTitle = title || state?.label || "This page";
  const description =
    message ||
    availabilityCopy[state?.reason] ||
    "This page is not available in the current student portal.";

  return (
    <section
      aria-labelledby="unavailable-feature-title"
      className="mx-auto my-8 max-w-2xl rounded-xl border bg-white p-6 shadow-sm"
    >
      <CircleOff className="mb-4 size-9 text-amber-600" aria-hidden="true" />
      <p className="text-sm font-medium uppercase tracking-wide text-amber-700">
        Not available yet
      </p>
      <h1
        id="unavailable-feature-title"
        className="mt-1 text-2xl font-semibold text-gray-950"
      >
        {featureTitle}
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-gray-600" role="status">
        {description}
      </p>
      <Button asChild className="mt-6">
        <Link to={routes.DASHBOARD.routes.home.path}>Return to dashboard</Link>
      </Button>
    </section>
  );
};

FeatureUnavailable.propTypes = {
  capabilityKey: PropTypes.string,
  title: PropTypes.string,
  message: PropTypes.string,
};

export default FeatureUnavailable;
