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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertCircle, CalendarPlus, Loader2, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTenantClassRelationships } from "../../relationships/hooks/useAcademicRelationships";
import { useCreateTenantTimetablePeriod } from "../hooks/useTenantTimetable";
import { tenantTimetablePeriodFormSchema } from "../schemas/tenantTimetable.schemas";
import {
  buildTenantTimetablePeriodPayload,
  getTenantTimetableCreatedNotice,
  getTenantTimetableErrorMessage,
  getTimetableSubjectOptions,
  getTimetableTeacherOptions,
  tenantTimetablePeriodDefaults,
  tenantTimetableWeekdayLabels,
} from "../utils/tenantTimetable.utils";

const defaults = () => ({ ...tenantTimetablePeriodDefaults });

const TenantTimetablePeriodForm = ({ classes, disabled, onCreated }) => {
  const [pendingValues, setPendingValues] = useState(null);
  const mutation = useCreateTenantTimetablePeriod();
  const form = useForm({
    resolver: zodResolver(tenantTimetablePeriodFormSchema),
    defaultValues: defaults(),
  });
  const classSectionId = useWatch({
    control: form.control,
    name: "classSectionId",
  });
  const classSubjectId = useWatch({
    control: form.control,
    name: "classSubjectId",
  });
  const relationshipsQuery = useTenantClassRelationships(classSectionId);
  const subjectOptions = useMemo(
    () => getTimetableSubjectOptions(relationshipsQuery.data),
    [relationshipsQuery.data],
  );
  const teacherOptions = useMemo(
    () => getTimetableTeacherOptions(subjectOptions, classSubjectId),
    [classSubjectId, subjectOptions],
  );
  const pendingClass = classes.find(
    ({ id }) => id === pendingValues?.classSectionId,
  );
  const pendingSubject = subjectOptions.find(
    ({ id }) => id === pendingValues?.classSubjectId,
  );
  const pendingTeacher = teacherOptions.find(
    ({ userId }) => userId === pendingValues?.teacherUserId,
  );

  const changeConfirmation = (open) => {
    if (mutation.isPending) return;
    if (!open) {
      setPendingValues(null);
      mutation.reset();
    }
  };

  const confirm = async () => {
    try {
      const period = await mutation.mutateAsync(
        buildTenantTimetablePeriodPayload(pendingValues),
      );
      onCreated(getTenantTimetableCreatedNotice(period));
      form.reset(defaults());
      setPendingValues(null);
    } catch {
      // Keep the exact reviewed values visible for an explicit retry.
    }
  };

  if (!classes.length) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>No current class-subject mapping is ready</AlertTitle>
        <AlertDescription>
          Create a current class, assign its subjects, and add a current Subject
          Teacher mapping before configuring regular periods.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      <Alert className="bg-muted/30">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>Class details are checked before saving</AlertTitle>
        <AlertDescription>
          We will confirm the class, subject, teacher, academic year, and any
          timetable clashes before adding this period.
        </AlertDescription>
      </Alert>
      <Form {...form}>
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit((values) => {
            mutation.reset();
            setPendingValues(values);
          })}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="classSectionId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Current class</FormLabel>
                  <Select
                    value={field.value}
                    disabled={disabled || mutation.isPending}
                    onValueChange={(value) => {
                      field.onChange(value);
                      form.setValue("classSubjectId", "", {
                        shouldValidate: true,
                      });
                      form.setValue("teacherUserId", "", {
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
                          {classSection.displayName} ·{" "}
                          {classSection.academicYear.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="classSubjectId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mapped subject</FormLabel>
                  <Select
                    value={field.value}
                    disabled={
                      disabled ||
                      mutation.isPending ||
                      !classSectionId ||
                      relationshipsQuery.isLoading ||
                      relationshipsQuery.isError
                    }
                    onValueChange={(value) => {
                      field.onChange(value);
                      form.setValue("teacherUserId", "", {
                        shouldValidate: true,
                      });
                    }}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a mapped subject" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {subjectOptions.map((classSubject) => (
                        <SelectItem
                          key={classSubject.id}
                          value={classSubject.id}
                        >
                          {classSubject.subject.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Only subjects with a current active teacher mapping appear.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          {relationshipsQuery.isLoading ? (
            <div className="flex items-center gap-2 rounded-lg border p-4 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading current
              subject-teacher mappings...
            </div>
          ) : null}
          {relationshipsQuery.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Class mappings could not be loaded</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>
                  {getTenantTimetableErrorMessage(relationshipsQuery.error)}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => relationshipsQuery.refetch()}
                >
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}
          {classSectionId &&
          !relationshipsQuery.isLoading &&
          !relationshipsQuery.isError &&
          !subjectOptions.length ? (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>No current Subject Teacher mapping</AlertTitle>
              <AlertDescription>
                Add or renew a Subject Teacher mapping in class relationships
                before creating a regular period.
              </AlertDescription>
            </Alert>
          ) : null}

          <FormField
            control={form.control}
            name="teacherUserId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Current Subject Teacher</FormLabel>
                <Select
                  value={field.value}
                  disabled={
                    disabled ||
                    mutation.isPending ||
                    !classSubjectId ||
                    !teacherOptions.length
                  }
                  onValueChange={field.onChange}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a teacher" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {teacherOptions.map((teacher) => (
                      <SelectItem key={teacher.userId} value={teacher.userId}>
                        {teacher.fullName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              control={form.control}
              name="weekday"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Weekday</FormLabel>
                  <Select
                    value={field.value}
                    disabled={disabled || mutation.isPending}
                    onValueChange={field.onChange}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(tenantTimetableWeekdayLabels).map(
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
              name="startTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Starts</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="time"
                      disabled={disabled || mutation.isPending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="endTime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ends</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="time"
                      disabled={disabled || mutation.isPending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              className="gap-2"
              disabled={
                disabled || mutation.isPending || relationshipsQuery.isLoading
              }
            >
              <CalendarPlus className="h-4 w-4" /> Review period
            </Button>
          </div>
        </form>
      </Form>

      <Dialog open={Boolean(pendingValues)} onOpenChange={changeConfirmation}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add this recurring period?</DialogTitle>
            <DialogDescription>
              Confirm the current mapping and time. Future changes archive this
              row and create a replacement; they never delete history.
            </DialogDescription>
          </DialogHeader>
          {pendingValues ? (
            <div className="space-y-2 rounded-lg border bg-muted/30 p-4 text-sm">
              <p className="font-semibold">
                {pendingSubject?.subject.name || "Mapped subject"} ·{" "}
                {pendingClass?.displayName || "Current class"}
              </p>
              <p>{pendingTeacher?.fullName || "Current Subject Teacher"}</p>
              <p>
                {tenantTimetableWeekdayLabels[pendingValues.weekday]} ·{" "}
                {pendingValues.startTime}–{pendingValues.endTime}
              </p>
            </div>
          ) : null}
          {mutation.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Period was not added</AlertTitle>
              <AlertDescription>
                {getTenantTimetableErrorMessage(mutation.error)} Review the
                current schedule and retry if the period is still absent.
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
              {mutation.isPending ? "Adding..." : "Add regular period"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TenantTimetablePeriodForm;
