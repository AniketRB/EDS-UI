/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { PERMISSIONS } from "@/utils/permissions.constants";
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Eye,
  Loader2,
  RotateCcw,
  Save,
} from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useOutletContext } from "react-router-dom";
import { routes } from "@/utils/app.constants";
import {
  hasAnyTenantPermission,
  hasTenantPermission,
} from "../utils/tenantContext.utils";
import { useUpdateTenantSchoolProfile } from "./hooks/useTenantSchoolProfile";
import { tenantSchoolProfileSchema } from "./schemas/tenantSchoolProfile.schemas";
import {
  buildTenantSchoolProfilePayload,
  getTenantProfileErrorMessage,
  getTenantSchoolProfileDefaults,
} from "./utils/tenantSchoolProfile.utils";

const TextField = ({ form, name, label, disabled, description, type = "text", ...props }) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl>
          <Input
            {...props}
            {...field}
            type={type}
            value={field.value ?? ""}
            disabled={disabled}
          />
        </FormControl>
        {description ? <FormDescription>{description}</FormDescription> : null}
        <FormMessage />
      </FormItem>
    )}
  />
);

const TenantSchoolProfileContent = ({ tenantContext }) => {
  const { school } = tenantContext;
  const canManage = hasTenantPermission(
    tenantContext,
    PERMISSIONS.MANAGE_TENANT_SCHOOL_PROFILE
  );
  const mutation = useUpdateTenantSchoolProfile();
  const form = useForm({
    resolver: zodResolver(tenantSchoolProfileSchema),
    defaultValues: getTenantSchoolProfileDefaults(school),
  });
  const archived = school.status === "ARCHIVED";
  const readOnly = !canManage || archived;

  useEffect(() => {
    form.reset(getTenantSchoolProfileDefaults(school));
  }, [form, school]);

  const submit = async (values) => {
    const payload = buildTenantSchoolProfilePayload(
      values,
      form.formState.dirtyFields
    );
    if (!Object.keys(payload.school).length) return;
    try {
      const result = await mutation.mutateAsync(payload);
      form.reset(getTenantSchoolProfileDefaults(result.school || values));
    } catch {
      // Preserve dirty profile fields for correction after a backend rejection.
    }
  };

  const reset = () => {
    form.reset(getTenantSchoolProfileDefaults(school));
    mutation.reset();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-primary">Canonical tenant profile</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            School profile
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Maintain school-owned display and contact information without changing
            backend-managed tenant identifiers.
          </p>
        </div>
        <Badge variant="outline">{school.status}</Badge>
      </div>

      {!canManage ? (
        <Alert>
          <Eye className="h-4 w-4" />
          <AlertTitle>Read-only school profile</AlertTitle>
          <AlertDescription>
            You can view the school profile, but you cannot change it.
          </AlertDescription>
        </Alert>
      ) : null}
      {archived ? (
        <Alert>
          <Archive className="h-4 w-4" />
          <AlertTitle>Archived school is read-only</AlertTitle>
          <AlertDescription>
            This profile cannot be changed while the school is archived.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Backend-managed identity</CardTitle>
          <CardDescription>
            Code and slug are shown for reference and never included in profile update
            requests.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border bg-muted/20 p-4">
            <p className="text-xs font-medium uppercase text-muted-foreground">Code</p>
            <p className="mt-1 font-medium">{school.code}</p>
          </div>
          <div className="rounded-lg border bg-muted/20 p-4">
            <p className="text-xs font-medium uppercase text-muted-foreground">Slug</p>
            <p className="mt-1 break-all font-medium">{school.slug}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Profile details</CardTitle>
          <CardDescription>
            Only changed fields are sent to the authenticated tenant endpoint.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(submit)} className="space-y-6" noValidate>
              {mutation.isError ? (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Profile was not saved</AlertTitle>
                  <AlertDescription>
                    {getTenantProfileErrorMessage(mutation.error)}
                  </AlertDescription>
                </Alert>
              ) : null}
              {mutation.isSuccess && !form.formState.isDirty ? (
                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                  <CheckCircle2 className="h-4 w-4" />
                  <AlertTitle>Profile saved</AlertTitle>
                  <AlertDescription>
          The latest school details are now appearing across the workspace.
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <TextField form={form} name="name" label="School name" disabled={readOnly || mutation.isPending} />
                </div>
                <TextField form={form} name="board" label="Board" disabled={readOnly || mutation.isPending} placeholder="CBSE, ICSE, State Board" />
                <TextField form={form} name="type" label="School type" disabled={readOnly || mutation.isPending} placeholder="K-12, Higher Secondary" />
                <TextField form={form} name="category" label="Category" disabled={readOnly || mutation.isPending} placeholder="Co-ed, Girls, Boys" />
                <TextField form={form} name="region" label="Region" disabled={readOnly || mutation.isPending} placeholder="City, State" />
                <TextField form={form} name="website" label="Website" type="url" disabled={readOnly || mutation.isPending} placeholder="https://school.example" />
                <TextField form={form} name="contactEmail" label="Contact email" type="email" disabled={readOnly || mutation.isPending} />
                <TextField form={form} name="contactPhone" label="Contact phone" type="tel" disabled={readOnly || mutation.isPending} />
                <TextField form={form} name="timezone" label="Timezone" disabled={readOnly || mutation.isPending} placeholder="Asia/Kolkata" />
                <TextField form={form} name="defaultLanguage" label="Default language" disabled={readOnly || mutation.isPending} placeholder="en" />
              </div>

              {canManage && !archived ? (
                <div className="flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-end">
                  <Button type="button" variant="outline" className="gap-2" onClick={reset} disabled={mutation.isPending || !form.formState.isDirty}>
                    <RotateCcw className="h-4 w-4" /> Reset changes
                  </Button>
                  <Button type="submit" className="gap-2" disabled={mutation.isPending || !form.formState.isDirty}>
                    {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {mutation.isPending ? "Saving..." : "Save profile"}
                  </Button>
                </div>
              ) : null}
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
};

const TenantSchoolProfile = () => {
  const { tenantContext } = useOutletContext();
  const canView = hasAnyTenantPermission(tenantContext, [
    PERMISSIONS.VIEW_TENANT_SCHOOL_PROFILE,
    PERMISSIONS.MANAGE_TENANT_SCHOOL_PROFILE,
  ]);
  if (!canView) return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  return <TenantSchoolProfileContent tenantContext={tenantContext} />;
};

export default TenantSchoolProfile;
