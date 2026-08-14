/* eslint-disable react/prop-types */
import { cn } from "@/lib/utils";
import { Link, useOutletContext } from "react-router-dom";
import { getCanonicalActorPath } from "../utils/actorIdentity.utils";

const ActorIdentityLink = ({
  actor,
  children,
  tenantScoped = false,
  relationshipScoped = false,
  identityHidden = false,
  className,
  ariaLabel,
}) => {
  const outlet = useOutletContext() ?? {};
  const path = getCanonicalActorPath({
    actor,
    tenantContext: outlet.tenantContext,
    tenantScoped,
    relationshipScoped,
    identityHidden,
  });
  const content = children ?? actor?.fullName ?? "School member";

  if (!path) return <span className={className}>{content}</span>;

  return (
    <Link
      to={path}
      aria-label={ariaLabel}
      className={cn(
        "rounded-sm underline decoration-muted-foreground/50 underline-offset-4 transition-colors hover:text-primary hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      {content}
    </Link>
  );
};

export default ActorIdentityLink;
