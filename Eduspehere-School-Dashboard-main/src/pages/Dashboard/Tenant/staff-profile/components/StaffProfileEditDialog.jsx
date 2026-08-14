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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Loader2, Pencil, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useUpdateStaffProfile } from "../hooks/useStaffProfile";
import {
  adminStaffProfileSchema,
  teacherStaffProfileSchema,
} from "../schemas/staffProfile.schemas";
import {
  buildStaffProfilePayload,
  getStaffProfileErrorMessage,
  staffProfileDefaults,
} from "../utils/staffProfile.utils";

const Field = ({
  form,
  name,
  label,
  type = "text",
  multiline = false,
  disabled,
}) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl>
          {multiline ? (
            <Textarea {...field} rows={4} disabled={disabled} />
          ) : (
            <Input {...field} type={type} disabled={disabled} />
          )}
        </FormControl>
        <FormMessage />
      </FormItem>
    )}
  />
);

const StaffProfileEditDialog = ({ profile, disabled, onUpdated }) => {
  const [open, setOpen] = useState(false);
  const teacher = profile.user.kind === "TEACHER";
  const mutation = useUpdateStaffProfile();
  const form = useForm({
    resolver: zodResolver(
      teacher ? teacherStaffProfileSchema : adminStaffProfileSchema,
    ),
    defaultValues: staffProfileDefaults(profile),
  });

  useEffect(() => {
    if (open) form.reset(staffProfileDefaults(profile));
  }, [form, open, profile]);

  const changeOpen = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) mutation.reset();
  };

  const submit = async (values) => {
    try {
      await mutation.mutateAsync(
        buildStaffProfilePayload(values, profile.user.kind),
      );
      onUpdated({
        title: "Profile updated",
        message: "Your editable biography and contact fields were saved.",
      });
      changeOpen(false);
    } catch {
      // Keep the bounded form values available for a deliberate retry.
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          disabled={disabled}
        >
          <Pencil className="h-4 w-4" /> Edit profile
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit your staff profile</DialogTitle>
          <DialogDescription>
            Roles, permissions, employee number, and teaching assignments are
            administrator-managed and cannot be changed here.
          </DialogDescription>
        </DialogHeader>
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Profile was not updated</AlertTitle>
            <AlertDescription>
              {getStaffProfileErrorMessage(mutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}
        <Form {...form}>
          <form
            className="space-y-4"
            noValidate
            onSubmit={form.handleSubmit(submit)}
          >
            <Field
              form={form}
              name="phone"
              label="Contact phone"
              type="tel"
              disabled={mutation.isPending}
            />
            {teacher ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    form={form}
                    name="title"
                    label="Professional title"
                    disabled={mutation.isPending}
                  />
                  <Field
                    form={form}
                    name="experience"
                    label="Experience"
                    disabled={mutation.isPending}
                  />
                </div>
                <Field
                  form={form}
                  name="education"
                  label="Education"
                  multiline
                  disabled={mutation.isPending}
                />
              </>
            ) : (
              <Field
                form={form}
                name="years"
                label="Years in education"
                type="number"
                disabled={mutation.isPending}
              />
            )}
            <Field
              form={form}
              name="bio"
              label="Biography"
              multiline
              disabled={mutation.isPending}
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
                  <Save className="h-4 w-4" />
                )}
                {mutation.isPending ? "Saving..." : "Save profile"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default StaffProfileEditDialog;
