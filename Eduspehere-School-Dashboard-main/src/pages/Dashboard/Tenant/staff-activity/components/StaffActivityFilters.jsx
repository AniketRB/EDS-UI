/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Search, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { tenantStaffActivityFilterSchema } from "../schemas/tenantStaffActivity.schemas";

const StaffActivityFilters = ({ search, onApply }) => {
  const form = useForm({
    resolver: zodResolver(tenantStaffActivityFilterSchema),
    defaultValues: { search },
    values: { search },
  });
  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(({ search: nextSearch }) =>
          onApply(nextSearch),
        )}
        className="flex flex-col gap-2 sm:flex-row"
        noValidate
      >
        <FormField
          control={form.control}
          name="search"
          render={({ field }) => (
            <FormItem className="min-w-0 flex-1">
              <FormLabel className="sr-only">Search active teachers</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  maxLength={120}
                  placeholder="Search teacher name or email"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" variant="outline">
          <Search className="mr-2 h-4 w-4" /> Search
        </Button>
        {search ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              form.reset({ search: "" });
              onApply("");
            }}
          >
            <X className="mr-2 h-4 w-4" /> Clear
          </Button>
        ) : null}
      </form>
    </Form>
  );
};

export default StaffActivityFilters;
