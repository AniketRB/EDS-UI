/* eslint-disable react/prop-types */
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, CircleDashed } from "lucide-react";
import { normalizeSetupProgress } from "../../utils/school.utils";

const isStepComplete = (step) =>
  step?.completed === true ||
  step?.isComplete === true ||
  ["COMPLETE", "COMPLETED", "DONE"].includes(
    String(step?.status || "").toUpperCase()
  );

const SchoolSetupProgress = ({ setupProgress }) => {
  const progress = normalizeSetupProgress(setupProgress);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Onboarding progress</p>
          <p className="text-xs text-muted-foreground">
            {progress.completed !== null && progress.total
              ? `${progress.completed} of ${progress.total} setup areas complete`
              : "Complete each setup area when the school is ready."}
          </p>
        </div>
        <span className="text-2xl font-semibold" aria-label={`${progress.percentage}% complete`}>
          {progress.percentage}%
        </span>
      </div>
      <Progress value={progress.percentage} aria-label="School onboarding progress" />

      {progress.steps.length ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {progress.steps.map((step, index) => {
            const complete = isStepComplete(step);
            const label = step?.label || step?.name || step?.key || `Step ${index + 1}`;

            return (
              <div
                key={step?.key || step?.id || label}
                className="flex items-center gap-2 rounded-md border p-2.5 text-sm"
              >
                {complete ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <CircleDashed className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <span>{label}</span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};

export default SchoolSetupProgress;
