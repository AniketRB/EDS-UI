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
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Loader2, School, Trash2 } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import { useModerateTenantEcho } from "../hooks/useTenantEcho";
import { tenantEchoModerationSchema } from "../schemas/tenantEcho.schemas";
import {
  buildTenantEchoModerationPayload,
  getTenantEchoErrorMessage,
  getTenantEchoModerationNotice,
  tenantEchoArchiveReasonLabels,
} from "../utils/tenantEcho.utils";

const defaultsFor = (action) => ({
  action: action || "PROMOTE_TO_WALL",
  reason: "NOT_SUITABLE",
  remark: "",
});

const copyFor = (action) => {
  if (action === "PROMOTE_TO_WALL") {
    return {
      title: "Promote this Echo to the class wall?",
      description:
        "The reflection becomes visible on the class wall, receives the configured class-promotion points, and enters the school-wall approval queue.",
      confirm: "Promote to wall",
    };
  }
  if (action === "ARCHIVE") {
    return {
      title: "Discard this Echo?",
      description:
        "The reflection stays outside the class and school walls. A private teacher remark is stored for staff context; the student receives only a neutral update.",
      confirm: "Discard Echo",
    };
  }
  return { title: "Moderate this Echo?", description: "", confirm: "Save" };
};

const TenantEchoModerationDialog = ({
  echo,
  action,
  onOpenChange,
  onCompleted,
}) => {
  const mutation = useModerateTenantEcho();
  const resetMutation = mutation.reset;
  const form = useForm({
    resolver: zodResolver(tenantEchoModerationSchema),
    defaultValues: defaultsFor(action),
  });
  const copy = copyFor(action);

  useEffect(() => {
    form.reset(defaultsFor(action));
    resetMutation();
  }, [action, echo?.id, form, resetMutation]);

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
        echoId: echo.id,
        payload: buildTenantEchoModerationPayload(values),
      });
      onCompleted(getTenantEchoModerationNotice(result, action));
      changeOpen(false);
    } catch {
      // Preserve the exact outcome so retry exercises backend idempotency.
    }
  };

  return (
    <Dialog open={Boolean(echo && action)} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        {echo ? (
          <div className="space-y-2 rounded-lg border bg-muted/30 p-4">
            <p className="text-sm font-medium">
              <ActorIdentityLink
                actor={echo.student}
                tenantScoped
                relationshipScoped
              />{" "}
              · {echo.classSection?.displayName}
            </p>
            <p className="max-h-40 overflow-y-auto whitespace-pre-wrap text-sm">
              {echo.text}
            </p>
          </div>
        ) : null}
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Moderation outcome was not saved</AlertTitle>
            <AlertDescription>
              {getTenantEchoErrorMessage(mutation.error)} Confirm again to retry
              the same outcome safely.
            </AlertDescription>
          </Alert>
        ) : null}

        <Form {...form}>
          <form
            className="space-y-4"
            noValidate
            onSubmit={form.handleSubmit(submit)}
          >
            {action === "ARCHIVE" ? (
              <div className="space-y-4">
                <FormField
                  control={form.control}
                  name="reason"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reason for discarding</FormLabel>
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
                          {Object.entries(tenantEchoArchiveReasonLabels).map(
                            ([value, label]) => (
                              <SelectItem key={value} value={value}>
                                {label}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="remark"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Private teacher remark</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          rows={4}
                          maxLength={500}
                          disabled={mutation.isPending}
                          placeholder="Record concise staff-only context for this decision."
                        />
                      </FormControl>
                      <FormDescription>
                        This remark is available only in the authorised staff
                        moderation record and is not included in the student
                        notification.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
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
                variant={action === "ARCHIVE" ? "destructive" : "default"}
                className="gap-2"
                disabled={mutation.isPending}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : action === "ARCHIVE" ? (
                  <Trash2 className="h-4 w-4" />
                ) : action === "PROMOTE_TO_WALL" ? (
                  <School className="h-4 w-4" />
                ) : null}
                {mutation.isPending ? "Saving..." : copy.confirm}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default TenantEchoModerationDialog;
