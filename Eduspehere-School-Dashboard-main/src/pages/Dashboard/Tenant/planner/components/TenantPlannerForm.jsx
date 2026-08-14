/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, CalendarPlus, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import { useCreateTenantPlannerEvent } from "../hooks/useTenantPlanner";
import { tenantPlannerFormSchema } from "../schemas/tenantPlanner.schemas";
import {
  buildTenantPlannerPayload,
  formatTenantPlannerDate,
  getTenantPlannerErrorMessage,
  getTenantPlannerSuccessNotice,
  tenantPlannerEventTypeLabels,
  tenantPlannerFormDefaults,
} from "../utils/tenantPlanner.utils";

const defaults = () => ({ ...tenantPlannerFormDefaults });

const TenantPlannerForm = ({ classes, classesLoading, onScheduled }) => {
  const mutation = useCreateTenantPlannerEvent();
  const [pendingValues, setPendingValues] = useState(null);
  const form = useForm({
    resolver: zodResolver(tenantPlannerFormSchema),
    defaultValues: defaults(),
  });
  const eventType = useWatch({ control: form.control, name: "eventType" });
  const classSectionId = useWatch({
    control: form.control,
    name: "classSectionId",
  });

  const pendingClass = classes.find(
    (item) => item.id === pendingValues?.classSectionId,
  );

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync(
        buildTenantPlannerPayload(pendingValues),
      );
      onScheduled(getTenantPlannerSuccessNotice(result));
      form.reset(defaults());
      setPendingValues(null);
    } catch {
      // Preserve exact values so an uncertain retry reuses the request key.
    }
  };

  const changeConfirmation = (open) => {
    if (mutation.isPending) return;
    if (!open) {
      setPendingValues(null);
      mutation.reset();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Schedule an event</CardTitle>
        <CardDescription>
          Create one teacher-owned future event. Class notifications snapshot
          currently enrolled students at creation time.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert className="bg-muted/30">
          <RefreshCw className="h-4 w-4" />
          <AlertTitle>Safe to retry</AlertTitle>
          <AlertDescription>
            If your connection drops, submit the same event again. The planner
            prevents accidental duplicates.
          </AlertDescription>
        </Alert>
        <Form {...form}>
          <form
            className="space-y-5"
            noValidate
            onSubmit={form.handleSubmit((values) => {
              mutation.reset();
              setPendingValues(values);
            })}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="eventType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Event type</FormLabel>
                    <Select
                      value={field.value}
                      disabled={mutation.isPending}
                      onValueChange={(value) => {
                        field.onChange(value);
                        if (value === "STAFF_MEETING") {
                          form.setValue("classSectionId", "", {
                            shouldValidate: true,
                          });
                          form.setValue("notifiesStudents", false, {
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
                        {Object.entries(tenantPlannerEventTypeLabels).map(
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
                name="classSectionId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mapped class</FormLabel>
                    <Select
                      value={field.value || "NONE"}
                      disabled={
                        mutation.isPending ||
                        classesLoading ||
                        eventType === "STAFF_MEETING"
                      }
                      onValueChange={(value) => {
                        const classId = value === "NONE" ? "" : value;
                        field.onChange(classId);
                        if (!classId) {
                          form.setValue("notifiesStudents", false, {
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
                        <SelectItem value="NONE">No student class</SelectItem>
                        {classes.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {getTenantTeachingClassLabel(item)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      Extra and remedial sessions require an active mapped
                      class.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      maxLength={180}
                      disabled={mutation.isPending}
                      placeholder="Event title"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={4}
                      maxLength={4000}
                      disabled={mutation.isPending}
                    />
                  </FormControl>
                  <FormDescription>
                    Only you can see this description in your planner.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="startsAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Starts at</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="datetime-local"
                        disabled={mutation.isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endsAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ends at (optional)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="datetime-local"
                        disabled={mutation.isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="notifiesStudents"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between gap-4 rounded-lg border p-4">
                  <div>
                    <FormLabel>Notify currently enrolled students</FormLabel>
                    <FormDescription>
                      Requires a class. Staff meetings cannot notify students.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={
                        mutation.isPending ||
                        !classSectionId ||
                        eventType === "STAFF_MEETING"
                      }
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                className="gap-2"
                disabled={mutation.isPending}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CalendarPlus className="h-4 w-4" />
                )}
                Review event
              </Button>
            </div>
          </form>
        </Form>

        <Dialog open={Boolean(pendingValues)} onOpenChange={changeConfirmation}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Schedule this planner event?</DialogTitle>
              <DialogDescription>
                Review the details carefully. Scheduled events are kept as part
                of your planner history.
              </DialogDescription>
            </DialogHeader>
            {pendingValues ? (
              <div className="space-y-2 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-semibold">{pendingValues.title}</p>
                <p>
                  {tenantPlannerEventTypeLabels[pendingValues.eventType]} ·{" "}
                  {formatTenantPlannerDate(pendingValues.startsAt)}
                </p>
                <p>
                  {pendingClass
                    ? getTenantTeachingClassLabel(pendingClass)
                    : "No student class"}
                  {pendingValues.notifiesStudents
                    ? " · Students will be notified"
                    : " · No student notification"}
                </p>
              </div>
            ) : null}
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Planner event was not scheduled</AlertTitle>
                <AlertDescription>
                  {getTenantPlannerErrorMessage(mutation.error)} Select Confirm
                  schedule again to retry safely.
                </AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => changeConfirmation(false)}
              >
                Back to edit
              </Button>
              <Button
                type="button"
                className="gap-2"
                disabled={mutation.isPending}
                onClick={confirm}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CalendarPlus className="h-4 w-4" />
                )}
                {mutation.isPending ? "Scheduling..." : "Confirm schedule"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default TenantPlannerForm;
