/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import AcademicFormStatus from "../components/AcademicFormStatus";
import AcademicSubmitButton from "../components/AcademicSubmitButton";
import { useCreateAcademicSetupResource } from "../hooks/useSchoolAcademicSetup";
import { subjectSchema } from "../schemas/academicSetup.schemas";
import { academicSetupResources } from "../utils/academicSetup.utils";

const defaults = { name: "", code: "", description: "" };

const SubjectForm = ({ schoolId, tenantMode = false, disabled }) => {
  const mutation = useCreateAcademicSetupResource(
    schoolId,
    academicSetupResources.subjects,
    { tenantMode }
  );
  const form = useForm({ resolver: zodResolver(subjectSchema), defaultValues: defaults });

  const submit = async (subject) => {
    try {
      await mutation.mutateAsync({ subject });
      form.reset(defaults);
    } catch {
      // Preserve user input after API validation errors.
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-3">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Subject name</FormLabel>
              <FormControl>
                <Input
                  placeholder="Example: Mathematics"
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
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Subject code</FormLabel>
              <FormControl>
                <Input
                  placeholder="Example: MATH"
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
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  className="min-h-20"
                  placeholder="Optional curriculum note"
                  disabled={disabled || mutation.isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <AcademicFormStatus mutation={mutation} successMessage="Subject created." />
        <AcademicSubmitButton
          disabled={disabled}
          isPending={mutation.isPending}
          label="Add subject"
          pendingLabel="Adding subject..."
        />
      </form>
    </Form>
  );
};

export default SubjectForm;
