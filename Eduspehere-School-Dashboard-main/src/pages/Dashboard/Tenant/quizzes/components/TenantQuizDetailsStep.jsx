/* eslint-disable react/prop-types */
import {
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
import { Textarea } from "@/components/ui/textarea";
import {
  getTenantTeachingClassLabel,
  getTenantTeachingClassSubjects,
} from "../../teacher/utils/tenantTeachingContext.utils";
import { useFormContext, useWatch } from "react-hook-form";

const TenantQuizDetailsStep = ({ classes, disabled }) => {
  const form = useFormContext();
  const classSectionId = useWatch({
    control: form.control,
    name: "classSectionId",
  });
  const subjects = getTenantTeachingClassSubjects(classes, classSectionId);

  return (
    <div className="space-y-6">
      <div className="grid gap-5 md:grid-cols-2">
        <FormField
          control={form.control}
          name="classSectionId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Class</FormLabel>
              <Select
                value={field.value}
                disabled={disabled}
                onValueChange={(value) => {
                  field.onChange(value);
                  form.setValue("classSubjectId", "", {
                    shouldDirty: true,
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
                  {classes.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {getTenantTeachingClassLabel(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                Only classes currently associated with you are available.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="classSubjectId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Subject</FormLabel>
              <Select
                value={field.value}
                disabled={disabled || !classSectionId}
                onValueChange={field.onChange}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a subject" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {subjects.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.subject.name}
                      {item.subject.code ? ` · ${item.subject.code}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                Subjects follow your live teaching mapping.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="title"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Quiz title</FormLabel>
            <FormControl>
              <Input
                {...field}
                autoFocus
                maxLength={180}
                placeholder="e.g. Photosynthesis checkpoint"
              />
            </FormControl>
            <FormDescription>
              Use a short title students will recognize at a glance.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="grid gap-5 md:grid-cols-2">
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description (optional)</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  rows={5}
                  maxLength={4000}
                  placeholder="What does this quiz cover?"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="instructions"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Instructions (optional)</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  rows={5}
                  maxLength={4000}
                  placeholder="Add any guidance students need before starting."
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  );
};

export default TenantQuizDetailsStep;
