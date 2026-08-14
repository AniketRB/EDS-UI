/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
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
import { Loader2, Send } from "lucide-react";
import { useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { createTenantInvitationFormSchema } from "../schemas/tenantUsers.schemas";
import {
  buildTenantInvitationPayload,
  tenantUserKindLabels,
} from "../utils/tenantUsers.utils";

const defaultsForKind = (kind, common = {}) => ({
  fullName: common.fullName ?? "",
  email: common.email ?? "",
  kind,
  ...(kind === "TEACHER"
    ? { profile: { employeeNo: "", title: "" } }
    : kind === "STUDENT"
      ? {
          profile: {
            admissionNo: "",
            rollNo: "",
            guardianName: "",
            guardianPhone: "",
          },
        }
      : {}),
});

const TextField = ({ form, name, label, placeholder, disabled, type = "text" }) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl>
          <Input
            type={type}
            placeholder={placeholder}
            disabled={disabled}
            value={field.value ?? ""}
            onChange={field.onChange}
            onBlur={field.onBlur}
            name={field.name}
            ref={field.ref}
          />
        </FormControl>
        <FormMessage />
      </FormItem>
    )}
  />
);

const InviteTenantUserForm = ({ allowedKinds, onInvite, isSubmitting }) => {
  const schema = useMemo(
    () => createTenantInvitationFormSchema(allowedKinds),
    [allowedKinds]
  );
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: defaultsForKind(allowedKinds[0]),
    shouldUnregister: true,
  });
  const selectedKind = useWatch({ control: form.control, name: "kind" });

  const changeKind = (kind) => {
    const { fullName, email } = form.getValues();
    form.reset(defaultsForKind(kind, { fullName, email }));
  };

  const submit = async (values) => {
    try {
      await onInvite(buildTenantInvitationPayload(values));
      form.reset(defaultsForKind(allowedKinds[0]));
    } catch {
      // Preserve strict form values when the backend rejects an identifier.
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            form={form}
            name="fullName"
            label="Full name"
            placeholder="Example: Ananya Sharma"
            disabled={isSubmitting}
          />
          <TextField
            form={form}
            name="email"
            label="Email"
            placeholder="name@school.example"
            type="email"
            disabled={isSubmitting}
          />
        </div>

        <FormField
          control={form.control}
          name="kind"
          render={({ field }) => (
            <FormItem>
              <FormLabel>User type</FormLabel>
              <Select
                value={field.value}
                onValueChange={changeKind}
                disabled={isSubmitting}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select user type" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {allowedKinds.map((kind) => (
                    <SelectItem key={kind} value={kind}>
                      {tenantUserKindLabels[kind]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                EduSphere generates and emails a temporary credential. No password
                is entered or displayed here.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {selectedKind === "TEACHER" ? (
          <section className="space-y-3 rounded-lg border p-4" aria-labelledby="teacher-profile-heading">
            <div>
              <h3 id="teacher-profile-heading" className="text-sm font-semibold">Teacher profile</h3>
              <p className="text-xs text-muted-foreground">Optional school-owned identifiers only.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField form={form} name="profile.employeeNo" label="Employee number" placeholder="Example: EMP-100" disabled={isSubmitting} />
              <TextField form={form} name="profile.title" label="Title" placeholder="Example: Class Teacher" disabled={isSubmitting} />
            </div>
          </section>
        ) : null}

        {selectedKind === "STUDENT" ? (
          <section className="space-y-3 rounded-lg border p-4" aria-labelledby="student-profile-heading">
            <div>
              <h3 id="student-profile-heading" className="text-sm font-semibold">Student profile</h3>
              <p className="text-xs text-muted-foreground">
                Identity details only. Academic year, class, and enrollment mappings
                are intentionally excluded from invitation.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField form={form} name="profile.admissionNo" label="Admission number" placeholder="Example: ADM-100" disabled={isSubmitting} />
              <TextField form={form} name="profile.rollNo" label="Roll number" placeholder="Example: ROLL-7" disabled={isSubmitting} />
              <TextField form={form} name="profile.guardianName" label="Guardian name" placeholder="Optional" disabled={isSubmitting} />
              <TextField form={form} name="profile.guardianPhone" label="Guardian phone" placeholder="Optional" type="tel" disabled={isSubmitting} />
            </div>
          </section>
        ) : null}

        <div className="flex justify-end border-t pt-4">
          <Button type="submit" className="gap-2" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {isSubmitting ? "Inviting..." : "Invite user"}
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default InviteTenantUserForm;
