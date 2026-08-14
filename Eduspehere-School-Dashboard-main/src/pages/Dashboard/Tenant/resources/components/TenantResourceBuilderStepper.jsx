/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

const TenantResourceBuilderStepper = ({ steps, currentStep, onStepChange }) => (
  <nav
    aria-label="Learning activity creation progress"
    className="overflow-x-auto rounded-2xl border bg-muted/40 p-1.5"
  >
    <ol className="grid min-w-[42rem] grid-cols-4 gap-1">
      {steps.map((step, index) => {
        const Icon = step.icon;
        const active = index === currentStep;
        const complete = index < currentStep;
        return (
          <li key={step.title}>
            <Button
              type="button"
              variant="ghost"
              aria-current={active ? "step" : undefined}
              className={cn(
                "h-auto w-full justify-start gap-3 rounded-xl px-3 py-2.5 text-left",
                active && "bg-background text-foreground shadow-sm",
              )}
              onClick={() => onStepChange(index)}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border bg-background text-muted-foreground",
                  (active || complete) &&
                    "border-primary/20 bg-primary/10 text-primary",
                )}
              >
                {complete ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-medium text-muted-foreground">
                  Step {index + 1}
                </span>
                <span className="block truncate text-sm font-semibold">
                  {step.title}
                </span>
              </span>
            </Button>
          </li>
        );
      })}
    </ol>
  </nav>
);

export default TenantResourceBuilderStepper;
