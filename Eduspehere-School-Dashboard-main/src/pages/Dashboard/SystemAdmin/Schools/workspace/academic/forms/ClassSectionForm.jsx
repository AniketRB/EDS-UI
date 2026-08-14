/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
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
import { classSectionSchema } from "../schemas/academicSetup.schemas";
import { academicSetupResources } from "../utils/academicSetup.utils";

const defaults = {
  academicYearId: "",
  gradeLevelId: "",
  sectionId: "",
  displayName: "",
  roomNo: "",
  capacity: "",
};

const SelectField = ({ form, name, label, placeholder, options, disabled }) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
          <FormControl>
            <SelectTrigger>
              <SelectValue placeholder={placeholder} />
            </SelectTrigger>
          </FormControl>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FormMessage />
      </FormItem>
    )}
  />
);

const ClassSectionForm = ({ schoolId, tenantMode = false, setup, unlockedYears, disabled }) => {
  const mutation = useCreateAcademicSetupResource(
    schoolId,
    academicSetupResources.classSections,
    { tenantMode }
  );
  const form = useForm({ resolver: zodResolver(classSectionSchema), defaultValues: defaults });
  const isDisabled = disabled || mutation.isPending;

  const submit = async (classSection) => {
    try {
      await mutation.mutateAsync({ classSection });
      form.reset(defaults);
    } catch {
      // Preserve user input after API validation errors.
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <SelectField
            form={form}
            name="academicYearId"
            label="Academic year"
            placeholder="Select year"
            disabled={isDisabled}
            options={unlockedYears.map((year) => ({
              value: year.id,
              label: `${year.name}${year.isCurrent ? " · Current" : ""}`,
            }))}
          />
          <SelectField
            form={form}
            name="gradeLevelId"
            label="Grade level"
            placeholder="Select grade"
            disabled={isDisabled}
            options={(setup.gradeLevels ?? []).map((grade) => ({
              value: grade.id,
              label: grade.name,
            }))}
          />
          <SelectField
            form={form}
            name="sectionId"
            label="Section"
            placeholder="Select section"
            disabled={isDisabled}
            options={(setup.sections ?? []).map((section) => ({
              value: section.id,
              label: section.name,
            }))}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <FormField
            control={form.control}
            name="displayName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Display name</FormLabel>
                <FormControl>
                  <Input placeholder="Generated when blank" disabled={isDisabled} {...field} />
                </FormControl>
                <FormDescription>Defaults to the selected grade and section.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="roomNo"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Room number</FormLabel>
                <FormControl>
                  <Input placeholder="Optional" disabled={isDisabled} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="capacity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Capacity</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="1"
                    max="500"
                    placeholder="Optional"
                    disabled={isDisabled}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <AcademicFormStatus mutation={mutation} successMessage="Class section created." />
        <div className="flex justify-end">
          <AcademicSubmitButton
            disabled={disabled}
            isPending={mutation.isPending}
            label="Create class section"
            pendingLabel="Creating class..."
          />
        </div>
      </form>
    </Form>
  );
};

export default ClassSectionForm;
