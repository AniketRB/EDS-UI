/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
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
import { RefreshCw, Search, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { tenantViewingAsFiltersSchema } from "../schemas/tenantViewingAs.schemas";

const ViewingAsFilters = ({ values, onApply, onClear, isFetching }) => {
  const form = useForm({
    resolver: zodResolver(tenantViewingAsFiltersSchema),
    values: { search: values.search, kind: values.kind },
  });

  return (
    <Form {...form}>
      <form
        className="grid gap-3 md:grid-cols-[minmax(14rem,1fr)_12rem_auto]"
        onSubmit={form.handleSubmit(onApply)}
      >
        <FormField
          control={form.control}
          name="search"
          render={({ field }) => (
            <FormItem>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <FormControl>
                  <Input
                    {...field}
                    className="pl-9"
                    placeholder="Search name, admission or employee number"
                    aria-label="Search Viewing As targets"
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="kind"
          render={({ field }) => (
            <FormItem>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger aria-label="Filter Viewing As targets by kind">
                    <SelectValue placeholder="All target types" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="ALL">Teachers and students</SelectItem>
                  <SelectItem value="TEACHER">Teachers</SelectItem>
                  <SelectItem value="STUDENT">Students</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex gap-2">
          <Button type="submit" variant="outline" disabled={isFetching}>
            {isFetching ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Apply
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => {
              form.reset({ search: "", kind: "ALL" });
              onClear();
            }}
            disabled={isFetching || (!values.search && values.kind === "ALL")}
            aria-label="Clear Viewing As filters"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default ViewingAsFilters;
