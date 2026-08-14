/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import AcademicFormStatus from "../components/AcademicFormStatus";
import AcademicSubmitButton from "../components/AcademicSubmitButton";
import { useCreateAcademicSetupResource } from "../hooks/useSchoolAcademicSetup";
import { sectionSchema } from "../schemas/academicSetup.schemas";
import { academicSetupResources } from "../utils/academicSetup.utils";

const defaults = { name: "", sortOrder: "" };

const SectionForm = ({ schoolId, tenantMode = false, disabled }) => {
  const mutation = useCreateAcademicSetupResource(
    schoolId,
    academicSetupResources.sections,
    { tenantMode }
  );
  const form = useForm({ resolver: zodResolver(sectionSchema), defaultValues: defaults });

  const submit = async (section) => {
    try {
      await mutation.mutateAsync({ section });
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
              <FormLabel>Section name</FormLabel>
              <FormControl>
                <Input
                  placeholder="Example: A"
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
          name="sortOrder"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Sort order</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="Optional"
                  disabled={disabled || mutation.isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <AcademicFormStatus mutation={mutation} successMessage="Section created." />
        <AcademicSubmitButton
          disabled={disabled}
          isPending={mutation.isPending}
          label="Add section"
          pendingLabel="Adding section..."
        />
      </form>
    </Form>
  );
};

export default SectionForm;
