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
import { minimalSchoolSchema } from "../schemas/school.schemas";
import { Loader2, Plus } from "lucide-react";
import { useForm } from "react-hook-form";

const SchoolForm = ({ onCreate, isSubmitting }) => {
  const form = useForm({
    resolver: zodResolver(minimalSchoolSchema),
    defaultValues: { name: "" },
  });

  const submitForm = async (values) => {
    try {
      await onCreate({ school: { name: values.name.trim() } });
      form.reset();
    } catch {
      // The dialog renders the API error and keeps the entered school name.
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submitForm)} className="space-y-5">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>School name</FormLabel>
              <FormControl>
                <Input
                  autoFocus
                  autoComplete="organization"
                  placeholder="Example: Sunrise Public School"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                EduSphere generates the school code and tenant slug securely.
                Additional setup happens inside the school workspace.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting} className="gap-2">
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            {isSubmitting ? "Creating school..." : "Create school"}
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default SchoolForm;
