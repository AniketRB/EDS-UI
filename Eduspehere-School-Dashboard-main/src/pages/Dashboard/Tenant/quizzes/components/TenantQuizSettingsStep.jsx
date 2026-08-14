/* eslint-disable react/prop-types */
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CalendarClock, LockKeyhole, ShieldCheck } from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";
import { toTenantQuizDateTimeInput } from "../utils/tenantQuizzes.utils";

const TenantQuizSettingsStep = ({
  editMode,
  originalQuiz,
  disabled = false,
}) => {
  const form = useFormContext();
  const activeConfiguration = editMode === "ACTIVE_CONFIGURATION";
  const availabilityMode = useWatch({
    control: form.control,
    name: "availabilityMode",
  });
  const availableFrom = useWatch({
    control: form.control,
    name: "availableFrom",
  });
  const deadline = useWatch({ control: form.control, name: "deadline" });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border bg-muted/20 p-5">
        <div className="mb-4 flex items-start gap-3">
          <CalendarClock className="mt-0.5 h-5 w-5 text-primary" />
          <div>
            <h3 className="font-semibold">When should students receive it?</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Publish immediately, or prepare it now and make it available at a
              specific date and time.
            </p>
          </div>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <FormField
            control={form.control}
            name="availabilityMode"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Availability</FormLabel>
                <Select
                  value={field.value}
                  disabled={disabled || activeConfiguration}
                  onValueChange={(value) => {
                    field.onChange(value);
                    if (value === "IMMEDIATE") {
                      form.setValue("availableFrom", "", {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }
                  }}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="IMMEDIATE">
                      Immediately after publishing
                    </SelectItem>
                    <SelectItem value="SCHEDULED">
                      Schedule for later
                    </SelectItem>
                  </SelectContent>
                </Select>
                <FormDescription>
                  {activeConfiguration
                    ? "Availability cannot change after students can access the quiz."
                    : "Scheduled quizzes stay hidden until their opening time."}
                </FormDescription>
              </FormItem>
            )}
          />
          {availabilityMode === "SCHEDULED" ? (
            <FormField
              control={form.control}
              name="availableFrom"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Available from</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="datetime-local"
                      disabled={disabled || activeConfiguration}
                    />
                  </FormControl>
                  <FormDescription>
                    For example, tomorrow at 11:00 AM.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <FormField
          control={form.control}
          name="deadline"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Submission deadline</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="datetime-local"
                  disabled={disabled}
                  min={
                    activeConfiguration
                      ? toTenantQuizDateTimeInput(originalQuiz?.deadline)
                      : availabilityMode === "SCHEDULED"
                        ? availableFrom || undefined
                        : undefined
                  }
                  onChange={(event) => {
                    field.onChange(event);
                    const unlockAt = form.getValues("answerKeyUnlockAt");
                    if (
                      !unlockAt ||
                      new Date(unlockAt) < new Date(event.target.value)
                    ) {
                      form.setValue("answerKeyUnlockAt", event.target.value, {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }
                  }}
                />
              </FormControl>
              <FormDescription>
                {activeConfiguration
                  ? "An active quiz deadline may only be extended."
                  : "Students can submit until this time."}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="answerKeyUnlockAt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Reveal answers</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type="datetime-local"
                  disabled={disabled}
                  min={
                    activeConfiguration
                      ? [
                          deadline,
                          toTenantQuizDateTimeInput(
                            originalQuiz?.answerKeyUnlockAt,
                          ),
                        ]
                          .filter(Boolean)
                          .sort()
                          .at(-1)
                      : deadline || undefined
                  }
                />
              </FormControl>
              <FormDescription>
                {activeConfiguration
                  ? "The reveal may only be postponed and must remain after the deadline."
                  : "Must be at or after the submission deadline."}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border bg-muted/30 p-5">
          <LockKeyhole className="mb-4 h-5 w-5 text-primary" />
          <h3 className="font-semibold">Automatic scoring</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Each question has one correct answer and a point value. Scores are
            calculated automatically after submission.
          </p>
        </div>
        <div className="rounded-2xl border bg-muted/30 p-5">
          <ShieldCheck className="mb-4 h-5 w-5 text-primary" />
          <h3 className="font-semibold">Answer-key protection</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Correct options and explanations remain hidden until the reveal
            time. This rule is enforced by the server.
          </p>
        </div>
      </div>
    </div>
  );
};

export default TenantQuizSettingsStep;
