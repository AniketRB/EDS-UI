/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldX,
} from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useReviewTenantAchievement } from "../hooks/useTenantAchievements";
import { tenantAchievementReviewSchema } from "../schemas/tenantAchievements.schemas";
import {
  buildTenantAchievementReviewPayload,
  getTenantAchievementErrorMessage,
  getTenantAchievementReviewNotice,
  tenantAchievementDeclineReasonLabels,
} from "../utils/tenantAchievements.utils";

const defaultsFor = (action, achievement) => ({
  action: action || "APPROVE",
  reason: "INSUFFICIENT_EVIDENCE",
  awardedPoints:
    achievement?.awardedPoints ?? achievement?.pointRange?.min ?? undefined,
});

const TenantAchievementReviewDialog = ({
  achievement,
  action,
  onOpenChange,
  onCompleted,
}) => {
  const mutation = useReviewTenantAchievement();
  const resetMutation = mutation.reset;
  const form = useForm({
    resolver: zodResolver(tenantAchievementReviewSchema),
    defaultValues: defaultsFor(action, achievement),
  });
  const secondApproval = achievement?.status === "NEEDS_SECOND_APPROVAL";
  const approve = action === "APPROVE";

  useEffect(() => {
    form.reset(defaultsFor(action, achievement));
    resetMutation();
  }, [achievement, action, form, resetMutation]);

  const changeOpen = (open) => {
    if (mutation.isPending) return;
    if (!open) {
      mutation.reset();
      onOpenChange(false);
    }
  };

  const submit = async (values) => {
    try {
      const result = await mutation.mutateAsync({
        achievementId: achievement.id,
        payload: buildTenantAchievementReviewPayload(values),
      });
      onCompleted(getTenantAchievementReviewNotice(result));
      changeOpen(false);
    } catch {
      // Keep the exact tagged decision visible for idempotent retry.
    }
  };

  return (
    <Dialog open={Boolean(achievement && action)} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {approve
              ? secondApproval
                ? "Provide the independent co-sign?"
                : "Verify this achievement?"
              : "Mark this achievement not verified?"}
          </DialogTitle>
          <DialogDescription>
            {approve
              ? secondApproval
                ? "Approval must come from someone other than the original verifier. The backend enforces that separation."
                : "The backend may finalize verification or route the record for an independent second approval."
              : "The evidence record remains preserved. Only a bounded reason tag is accepted; there is no delete action."}
          </DialogDescription>
        </DialogHeader>
        {achievement ? (
          <div className="space-y-2 rounded-lg border bg-muted/30 p-4 text-sm">
            <p className="font-semibold">{achievement.title}</p>
            <p>
              <ActorIdentityLink
                actor={achievement.student}
                tenantScoped
                relationshipScoped
              />{" "}
              · {achievement.classSection?.displayName}
            </p>
            <p>{achievement.category}</p>
            {achievement.evidenceUrl ? (
              <a
                href={achievement.evidenceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
              >
                Open HTTPS evidence <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <p className="text-destructive">
                Safe HTTPS evidence is unavailable.
              </p>
            )}
          </div>
        ) : null}
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Review outcome was not saved</AlertTitle>
            <AlertDescription>
              {getTenantAchievementErrorMessage(mutation.error)} Confirm again
              to retry the same outcome.
            </AlertDescription>
          </Alert>
        ) : null}
        <Form {...form}>
          <form
            className="space-y-4"
            noValidate
            onSubmit={form.handleSubmit(submit)}
          >
            {!approve ? (
              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Verification reason</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={mutation.isPending}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(
                          tenantAchievementDeclineReasonLabels,
                        ).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      Free-form rejection text is intentionally not accepted.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : approve && !secondApproval && achievement?.pointRange ? (
              <FormField
                control={form.control}
                name="awardedPoints"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between gap-3">
                      <FormLabel>Awarded points</FormLabel>
                      <span className="rounded-md border bg-muted/30 px-3 py-1 text-sm font-semibold">
                        {field.value} points
                      </span>
                    </div>
                    <FormControl>
                      <input
                        type="range"
                        min={achievement.pointRange.min}
                        max={achievement.pointRange.max}
                        step="1"
                        value={field.value}
                        disabled={mutation.isPending}
                        className="w-full accent-primary"
                        onChange={(event) =>
                          field.onChange(Number(event.target.value))
                        }
                      />
                    </FormControl>
                    <FormDescription>
                      Allowed range: {achievement.pointRange.min}–
                      {achievement.pointRange.max}. This category contributes up
                      to {achievement.growthWeight}% of the Participation &amp;
                      Growth signal per verified activity.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : secondApproval && achievement?.awardedPoints !== null ? (
              <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                Co-signing preserves the original award of{" "}
                {achievement.awardedPoints} points.
              </div>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => changeOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant={approve ? "default" : "destructive"}
                className="gap-2"
                disabled={
                  mutation.isPending || (approve && !achievement?.evidenceUrl)
                }
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : approve ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <ShieldX className="h-4 w-4" />
                )}
                {mutation.isPending
                  ? "Saving..."
                  : approve
                    ? secondApproval
                      ? "Confirm co-sign"
                      : "Confirm verification"
                    : "Confirm not verified"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default TenantAchievementReviewDialog;
