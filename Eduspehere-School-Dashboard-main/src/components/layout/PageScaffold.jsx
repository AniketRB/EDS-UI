import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Check, ChevronRight } from "lucide-react";
import PropTypes from "prop-types";

export const PageScaffold = ({ children, className }) => (
  <div className={cn("app-page min-w-0 max-w-full", className)}>{children}</div>
);

export const PageHeader = ({
  eyebrow,
  title,
  description,
  actions,
  meta,
}) => (
  <header className="app-page-header">
    <div className="min-w-0">
      {eyebrow ? <p className="app-eyebrow">{eyebrow}</p> : null}
      <h1>{title}</h1>
      {description ? <p>{description}</p> : null}
      {meta ? <div className="mt-3 flex flex-wrap gap-2">{meta}</div> : null}
    </div>
    {actions ? <div className="app-page-actions">{actions}</div> : null}
  </header>
);

export const SectionCard = ({
  title,
  description,
  action,
  children,
  className,
}) => (
  <section className={cn("app-section-card", className)}>
    {title || description || action ? (
      <div className="app-section-card__header">
        <div className="min-w-0">
          {title ? <h2>{title}</h2> : null}
          {description ? <p>{description}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    ) : null}
    <div className="app-section-card__content">{children}</div>
  </section>
);

export const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}) => (
  <div className={cn("app-empty-state", compact && "app-empty-state--compact")}>
    {Icon ? (
      <span className="app-empty-state__icon">
        <Icon aria-hidden="true" />
      </span>
    ) : null}
    <h3>{title}</h3>
    {description ? <p>{description}</p> : null}
    {action ? <div className="mt-4">{action}</div> : null}
  </div>
);

export const StepProgress = ({ steps, currentStep }) => (
  <nav aria-label="Form progress" className="app-step-progress">
    <ol>
      {steps.map((step, index) => {
        const number = index + 1;
        const complete = number < currentStep;
        const current = number === currentStep;
        return (
          <li
            key={step}
            aria-current={current ? "step" : undefined}
            className={cn(
              complete && "is-complete",
              current && "is-current",
            )}
          >
            <span className="app-step-progress__number">
              {complete ? <Check aria-hidden="true" /> : number}
            </span>
            <span>{step}</span>
            {number < steps.length ? (
              <ChevronRight aria-hidden="true" className="app-step-progress__arrow" />
            ) : null}
          </li>
        );
      })}
    </ol>
  </nav>
);

export const ContextBadge = ({ children }) => (
  <Badge variant="outline" className="rounded-full bg-background/80">
    {children}
  </Badge>
);

PageScaffold.propTypes = {
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
};
PageHeader.propTypes = {
  eyebrow: PropTypes.string,
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  actions: PropTypes.node,
  meta: PropTypes.node,
};
SectionCard.propTypes = {
  title: PropTypes.string,
  description: PropTypes.string,
  action: PropTypes.node,
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
};
EmptyState.propTypes = {
  icon: PropTypes.elementType,
  title: PropTypes.string.isRequired,
  description: PropTypes.string,
  action: PropTypes.node,
  compact: PropTypes.bool,
};
StepProgress.propTypes = {
  steps: PropTypes.arrayOf(PropTypes.string).isRequired,
  currentStep: PropTypes.number.isRequired,
};
ContextBadge.propTypes = { children: PropTypes.node.isRequired };
