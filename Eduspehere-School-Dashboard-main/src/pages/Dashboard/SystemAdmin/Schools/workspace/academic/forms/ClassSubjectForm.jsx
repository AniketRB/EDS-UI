/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useForm } from "react-hook-form";
import AcademicFormStatus from "../components/AcademicFormStatus";
import AcademicSubmitButton from "../components/AcademicSubmitButton";
import { useCreateAcademicSetupResource } from "../hooks/useSchoolAcademicSetup";
import { classSubjectSchema } from "../schemas/academicSetup.schemas";
import { academicSetupResources } from "../utils/academicSetup.utils";

const defaults = {
  classSectionId: "",
  subjectId: "",
  isCore: true,
  sortOrder: 0,
};

const ClassSubjectForm = ({ schoolId, tenantMode = false, classSections, subjects, disabled }) => {
  const mutation = useCreateAcademicSetupResource(
    schoolId,
    academicSetupResources.classSubjects,
    { tenantMode }
  );
  const form = useForm({ resolver: zodResolver(classSubjectSchema), defaultValues: defaults });
  const isDisabled = disabled || mutation.isPending;

  const submit = async (classSubject) => {
    try {
      await mutation.mutateAsync({ classSubject });
      form.reset(defaults);
    } catch {
      // Preserve user input after API validation errors.
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField
            control={form.control}
            name="classSectionId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Class section</FormLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isDisabled}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a class" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {classSections.map((classSection) => (
                      <SelectItem key={classSection.id} value={classSection.id}>
                        {classSection.displayName} · {classSection.academicYear?.name}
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
            name="subjectId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Subject</FormLabel>
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={isDisabled}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a subject" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {subjects.map((subject) => (
                      <SelectItem key={subject.id} value={subject.id}>
                        {subject.name}{subject.code ? ` · ${subject.code}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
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
                    disabled={isDisabled}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="isCore"
            render={({ field }) => (
              <FormItem className="flex items-start gap-3 space-y-0 rounded-md border p-3">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={isDisabled}
                  />
                </FormControl>
                <div className="space-y-1">
                  <FormLabel>Core subject</FormLabel>
                  <FormDescription>Mark this as part of the class core curriculum.</FormDescription>
                </div>
              </FormItem>
            )}
          />
        </div>

        <AcademicFormStatus mutation={mutation} successMessage="Subject assigned to class." />
        <div className="flex justify-end">
          <AcademicSubmitButton
            disabled={disabled}
            isPending={mutation.isPending}
            label="Assign subject"
            pendingLabel="Assigning subject..."
          />
        </div>
      </form>
    </Form>
  );
};

export default ClassSubjectForm;
