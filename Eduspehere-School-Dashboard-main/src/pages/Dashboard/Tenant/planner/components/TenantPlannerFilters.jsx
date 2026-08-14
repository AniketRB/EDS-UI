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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Filter, RefreshCw, X } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import { tenantPlannerFilterSchema } from "../schemas/tenantPlanner.schemas";
import {
  getTenantPlannerFilterDefaults,
  tenantPlannerEventTypeLabels,
} from "../utils/tenantPlanner.utils";

const formValues = (filters) => ({
  from: filters.from,
  to: filters.to,
  eventType: filters.eventType,
  classSectionId: filters.classSectionId,
});

const TenantPlannerFilters = ({
  filters,
  classes,
  disabled,
  onApply,
  onClear,
}) => {
  const form = useForm({
    resolver: zodResolver(tenantPlannerFilterSchema),
    defaultValues: formValues(filters),
  });

  useEffect(() => {
    form.reset(formValues(filters));
  }, [filters, form]);

  const defaults = getTenantPlannerFilterDefaults();
  const canClear =
    filters.from !== defaults.from ||
    filters.to !== defaults.to ||
    filters.eventType !== "ALL" ||
    Boolean(filters.classSectionId);

  return (
    <Form {...form}>
      <form
        className="grid gap-3 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end"
        noValidate
        onSubmit={form.handleSubmit(onApply)}
      >
        <FormField
          control={form.control}
          name="from"
          render={({ field }) => (
            <FormItem>
              <FormLabel>From</FormLabel>
              <FormControl>
                <Input {...field} type="date" disabled={disabled} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="to"
          render={({ field }) => (
            <FormItem>
              <FormLabel>To</FormLabel>
              <FormControl>
                <Input {...field} type="date" disabled={disabled} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="eventType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Event type</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={disabled}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="ALL">All event types</SelectItem>
                  {Object.entries(tenantPlannerEventTypeLabels).map(
                    ([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="classSectionId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Class</FormLabel>
              <Select
                value={field.value || "ALL"}
                onValueChange={(value) =>
                  field.onChange(value === "ALL" ? "" : value)
                }
                disabled={disabled}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="ALL">All classes</SelectItem>
                  {classes.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {getTenantTeachingClassLabel(item)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex gap-2">
          <Button
            type="submit"
            variant="outline"
            className="gap-2"
            disabled={disabled}
          >
            {disabled ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Filter className="h-4 w-4" />
            )}
            Apply
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Reset planner filters"
            disabled={disabled || !canClear}
            onClick={() => {
              form.reset(defaults);
              onClear();
            }}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default TenantPlannerFilters;
