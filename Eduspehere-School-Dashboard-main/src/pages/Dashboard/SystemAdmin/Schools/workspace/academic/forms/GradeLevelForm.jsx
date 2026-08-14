/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import AcademicFormStatus from "../components/AcademicFormStatus";
import AcademicSubmitButton from "../components/AcademicSubmitButton";
import { useCreateAcademicSetupResource } from "../hooks/useSchoolAcademicSetup";
import { gradeLevelSchema } from "../schemas/academicSetup.schemas";
import { academicSetupResources } from "../utils/academicSetup.utils";

const defaults = { name: "", gradeNumber: "", sortOrder: "" };

const GradeLevelForm = ({ schoolId, tenantMode = false, disabled }) => {
  const mutation = useCreateAcademicSetupResource(
    schoolId,
    academicSetupResources.gradeLevels,
    { tenantMode }
  );
  const form = useForm({ resolver: zodResolver(gradeLevelSchema), defaultValues: defaults });

  const submit = async (gradeLevel) => {
    try {
      await mutation.mutateAsync({ gradeLevel });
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
              <FormLabel>Grade name</FormLabel>
              <FormControl>
                <Input
                  placeholder="Example: Grade 8"
                  disabled={disabled || mutation.isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-2 gap-3">
          <FormField
            control={form.control}
            name="gradeNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Grade number</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="-2"
                    max="12"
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
                    placeholder="Auto"
                    disabled={disabled || mutation.isPending}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <AcademicFormStatus mutation={mutation} successMessage="Grade level created." />
        <AcademicSubmitButton
          disabled={disabled}
          isPending={mutation.isPending}
          label="Add grade"
          pendingLabel="Adding grade..."
        />
      </form>
    </Form>
  );
};

export default GradeLevelForm;
