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
  DialogTrigger,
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
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Send,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import TenantStudentSelector from "../../resources/components/TenantStudentSelector";
import { useTenantTeachingContext } from "../../teacher/hooks/useTenantTeachingContext";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import { useComposeTenantTeacherNotice } from "../hooks/useTenantTeacherNotice";
import { tenantTeacherNoticeFormSchema } from "../schemas/tenantTeacherNotice.schemas";
import {
  buildTenantTeacherNoticePayload,
  getCurrentTenantTeachingClasses,
  getTenantTeacherNoticeCreatedNotice,
  getTenantTeacherNoticeErrorMessage,
  tenantTeacherNoticeFormDefaults,
  tenantTeacherNoticeTargetLabels,
} from "../utils/tenantTeacherNotice.utils";
import TeacherNoticePreview from "./TeacherNoticePreview";

const defaults = () => ({
  ...tenantTeacherNoticeFormDefaults,
  studentUserIds: [],
});

const TeacherNoticeDialog = ({ disabled, onCreated }) => {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState(null);
  const teachingQuery = useTenantTeachingContext(open && !disabled);
  const mutation = useComposeTenantTeacherNotice();
  const form = useForm({
    resolver: zodResolver(tenantTeacherNoticeFormSchema),
    defaultValues: defaults(),
  });
  const targetType = useWatch({ control: form.control, name: "targetType" });
  const classSectionId = useWatch({
    control: form.control,
    name: "classSectionId",
  });
  const studentUserIds =
    useWatch({ control: form.control, name: "studentUserIds" }) || [];
  const subject = useWatch({ control: form.control, name: "subject" });
  const body = useWatch({ control: form.control, name: "body" });
  const urgent = useWatch({ control: form.control, name: "urgent" });
  const classes = useMemo(
    () => getCurrentTenantTeachingClasses(teachingQuery.data?.classes),
    [teachingQuery.data?.classes],
  );
  const selectedClass = classes.find(({ id }) => id === classSectionId);

  const resetDialog = () => {
    mutation.reset();
    setResult(null);
    form.reset(defaults());
  };

  const changeOpen = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) resetDialog();
  };

  const submit = async (values) => {
    try {
      const nextResult = await mutation.mutateAsync(
        buildTenantTeacherNoticePayload(values),
      );
      setResult(nextResult);
      onCreated?.(getTenantTeacherNoticeCreatedNotice(nextResult));
    } catch {
      // Keep the normalized audience and idempotency key available for retry.
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          className="gap-2"
          disabled={disabled}
          title={disabled ? "Viewing As is read-only" : undefined}
        >
          <MessageSquarePlus className="h-4 w-4" /> Compose notice
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Compose a teacher notice</DialogTitle>
          <DialogDescription>
            Choose a live teaching audience. School, teacher, mappings, and
            current enrollment are verified again when you send.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-5">
            <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>
                {result.idempotentReplay
                  ? "Notice already sent"
                  : "Notice sent"}
              </AlertTitle>
              <AlertDescription>
                {Number(result.notice?.recipientCount ?? 0)} current student
                {Number(result.notice?.recipientCount ?? 0) === 1
                  ? ""
                  : "s"}{" "}
                received this notification.
              </AlertDescription>
            </Alert>
            <TeacherNoticePreview
              targetType={result.notice?.targetType}
              classCount={result.notice?.classes?.length ?? 0}
              selectedClass={result.notice?.classes?.[0] ?? null}
              selectedStudentCount={result.notice?.recipientCount ?? 0}
              subject={result.notice?.subject}
              body={result.notice?.body}
              urgent={result.notice?.urgent}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => changeOpen(false)}
              >
                Done
              </Button>
              <Button type="button" className="gap-2" onClick={resetDialog}>
                <RefreshCw className="h-4 w-4" /> Compose another
              </Button>
            </DialogFooter>
          </div>
        ) : teachingQuery.isLoading ? (
          <div className="space-y-3" aria-label="Loading teaching context">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-20 animate-pulse rounded-lg bg-muted"
              />
            ))}
          </div>
        ) : teachingQuery.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Your classes could not be loaded</AlertTitle>
            <AlertDescription className="space-y-3">
              <p>{getTenantTeacherNoticeErrorMessage(teachingQuery.error)}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => teachingQuery.refetch()}
              >
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : !classes.length ? (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>No classes available</AlertTitle>
            <AlertDescription>
              You need a current class or subject assignment before you can send
              a notice.
            </AlertDescription>
          </Alert>
        ) : (
          <Form {...form}>
            <form
              className="space-y-5"
              noValidate
              onSubmit={form.handleSubmit(submit)}
            >
              {mutation.isError ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Notice was not sent</AlertTitle>
                  <AlertDescription>
                    {getTenantTeacherNoticeErrorMessage(mutation.error)} Your
                    message is still here so you can try again.
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="targetType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Send to</FormLabel>
                      <Select
                        value={field.value}
                        disabled={mutation.isPending}
                        onValueChange={(value) => {
                          field.onChange(value);
                          form.setValue("studentUserIds", [], {
                            shouldValidate: true,
                          });
                          if (value === "ALL_MY_CLASSES") {
                            form.setValue("classSectionId", "", {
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
                          {Object.entries(tenantTeacherNoticeTargetLabels).map(
                            ([value, label]) => (
                              <SelectItem key={value} value={value}>
                                {label}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Audience membership is derived and snapshotted by the
                        server.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {targetType !== "ALL_MY_CLASSES" ? (
                  <FormField
                    control={form.control}
                    name="classSectionId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Current mapped class</FormLabel>
                        <Select
                          value={field.value}
                          disabled={mutation.isPending}
                          onValueChange={(value) => {
                            field.onChange(value);
                            form.setValue("studentUserIds", [], {
                              shouldValidate: true,
                            });
                          }}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a class" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {classes.map((classSection) => (
                              <SelectItem
                                key={classSection.id}
                                value={classSection.id}
                              >
                                {getTenantTeachingClassLabel(classSection)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : (
                  <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                    All {classes.length} current mapped class
                    {classes.length === 1 ? "" : "es"} will be resolved again
                    when you send.
                  </div>
                )}
              </div>

              {targetType === "INDIVIDUAL_STUDENTS" ? (
                <FormField
                  control={form.control}
                  name="studentUserIds"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Current students</FormLabel>
                      <TenantStudentSelector
                        classSectionId={classSectionId}
                        selectedIds={field.value}
                        onChange={field.onChange}
                        disabled={mutation.isPending}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}

              <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
                <FormField
                  control={form.control}
                  name="subject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Subject</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          maxLength={180}
                          disabled={mutation.isPending}
                          placeholder="What should students notice?"
                        />
                      </FormControl>
                      <FormDescription>
                        {field.value.length}/180 characters
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="urgent"
                  render={({ field }) => (
                    <FormItem className="flex min-w-44 items-center justify-between gap-4 rounded-lg border p-3">
                      <div>
                        <FormLabel>Urgent</FormLabel>
                        <FormDescription>
                          Highlight in the inbox.
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          disabled={mutation.isPending}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Message</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={7}
                        maxLength={5000}
                        disabled={mutation.isPending}
                        placeholder="Write the student-facing notice."
                      />
                    </FormControl>
                    <FormDescription>
                      {field.value.length}/5000 characters
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <TeacherNoticePreview
                targetType={targetType}
                selectedClass={selectedClass}
                selectedStudentCount={studentUserIds.length}
                classCount={classes.length}
                subject={subject}
                body={body}
                urgent={urgent}
              />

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
                  className="gap-2"
                  disabled={mutation.isPending}
                >
                  {mutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {mutation.isPending ? "Sending..." : "Send notice"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default TeacherNoticeDialog;
