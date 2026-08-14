/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Plus, Trash2 } from "lucide-react";
import { useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import AcademicFormStatus from "../components/AcademicFormStatus";
import AcademicSubmitButton from "../components/AcademicSubmitButton";
import { useCreateAcademicSetupResource, useUpdateAcademicYear } from "../hooks/useSchoolAcademicSetup";
import { academicYearSchema } from "../schemas/academicSetup.schemas";
import { academicSetupResources } from "../utils/academicSetup.utils";

const defaults = {
  name: "",
  startsOn: "",
  endsOn: "",
  isCurrent: false,
  terms: [],
};

const toDateInput = (value) => (typeof value === "string" ? value.slice(0, 10) : "");

const valuesFromAcademicYear = (academicYear) => academicYear ? {
  name: academicYear.name ?? "",
  startsOn: toDateInput(academicYear.startsOn),
  endsOn: toDateInput(academicYear.endsOn),
  isCurrent: Boolean(academicYear.isCurrent),
  terms: (academicYear.terms ?? []).map((term) => ({
    id: term.id,
    name: term.name,
    startsOn: toDateInput(term.startsOn),
    endsOn: toDateInput(term.endsOn),
    sortOrder: term.sortOrder,
  })),
} : defaults;

const AcademicYearForm = ({ schoolId, tenantMode = false, disabled, academicYear, onSuccess }) => {
  const createMutation = useCreateAcademicSetupResource(
    schoolId,
    academicSetupResources.academicYears,
    { tenantMode }
  );
  const updateMutation = useUpdateAcademicYear(schoolId, academicYear?.id, { tenantMode });
  const mutation = academicYear ? updateMutation : createMutation;
  const form = useForm({
    resolver: zodResolver(academicYearSchema),
    defaultValues: valuesFromAcademicYear(academicYear),
  });
  const terms = useFieldArray({ control: form.control, name: "terms" });

  useEffect(() => {
    form.reset(valuesFromAcademicYear(academicYear));
  }, [academicYear, form]);

  const submit = async (values) => {
    try {
      await mutation.mutateAsync({ academicYear: values });
      if (!academicYear) form.reset(defaults);
      onSuccess?.();
    } catch {
      // Preserve the form so the System Admin can correct the API error.
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Academic year name</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Example: 2026-27"
                    disabled={disabled || mutation.isPending}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="startsOn"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Starts on</FormLabel>
                <FormControl>
                  <Input type="date" disabled={disabled || mutation.isPending} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="endsOn"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Ends on</FormLabel>
                <FormControl>
                  <Input type="date" disabled={disabled || mutation.isPending} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="isCurrent"
          render={({ field }) => (
            <FormItem className="flex items-start gap-3 space-y-0 rounded-md border p-3">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={disabled || mutation.isPending}
                />
              </FormControl>
              <div className="space-y-1">
                <FormLabel>Make this the current academic year</FormLabel>
                <FormDescription>
                  Any existing current year will be moved out of the current state.
                </FormDescription>
              </div>
            </FormItem>
          )}
        />

        <div className="space-y-3 rounded-md border p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Terms</p>
              <p className="text-xs text-muted-foreground">
                Optional. Every term must stay within the academic year dates.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="gap-2"
              disabled={disabled || mutation.isPending || terms.fields.length >= 12}
              onClick={() =>
                terms.append({
                  name: `Term ${terms.fields.length + 1}`,
                  startsOn: "",
                  endsOn: "",
                  sortOrder: terms.fields.length + 1,
                })
              }
            >
              <Plus className="h-4 w-4" />
              Add term
            </Button>
          </div>

          {terms.fields.length === 0 ? (
            <p className="rounded-md bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
              No terms added. You can create the calendar without terms and add a
              fuller calendar in a later academic year.
            </p>
          ) : null}

          {terms.fields.map((term, index) => (
            <div key={term.id} className="grid gap-3 rounded-md bg-muted/30 p-3 sm:grid-cols-2">
              <FormField
                control={form.control}
                name={`terms.${index}.name`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Term name</FormLabel>
                    <FormControl>
                      <Input disabled={disabled || mutation.isPending} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`terms.${index}.sortOrder`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sort order</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        disabled={disabled || mutation.isPending}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`terms.${index}.startsOn`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Starts on</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        disabled={disabled || mutation.isPending}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`terms.${index}.endsOn`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ends on</FormLabel>
                    <FormControl>
                      <Input
                        type="date"
                        disabled={disabled || mutation.isPending}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="sm:col-span-2 sm:text-right">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="gap-2 text-destructive hover:text-destructive"
                  disabled={disabled || mutation.isPending}
                  onClick={() => terms.remove(index)}
                >
                  <Trash2 className="h-4 w-4" />
                  Remove term
                </Button>
              </div>
            </div>
          ))}
        </div>

        <AcademicFormStatus
          mutation={mutation}
          successMessage={academicYear ? "Academic year updated." : "Academic year created."}
        />
        <div className="flex justify-end">
          <AcademicSubmitButton
            disabled={disabled}
            isPending={mutation.isPending}
            label={academicYear ? "Save changes" : "Add academic year"}
            pendingLabel={academicYear ? "Saving changes..." : "Adding year..."}
          />
        </div>
      </form>
    </Form>
  );
};

export default AcademicYearForm;
