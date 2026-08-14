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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Filter } from "lucide-react";
import { useForm } from "react-hook-form";
import {
  tenantAnomalyFilterSchema,
  tenantAnomalyStates,
  tenantAnomalyTypes,
} from "../schemas/tenantAnomalies.schemas";
import { tenantAnomalyTypeLabels } from "../utils/tenantAnomalies.utils";

const stateLabels = Object.freeze({
  OPEN: "Open",
  RESOLVED: "Resolved",
  ALL: "All states",
});

const AnomalyFilters = ({ values, onApply }) => {
  const form = useForm({
    resolver: zodResolver(tenantAnomalyFilterSchema),
    defaultValues: { state: values.state, type: values.type },
    values: { state: values.state, type: values.type },
  });
  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onApply)}
        className="grid gap-2 sm:grid-cols-[180px_minmax(220px,1fr)_auto]"
        noValidate
      >
        <FormField
          control={form.control}
          name="state"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="sr-only">Anomaly state</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {tenantAnomalyStates.map((state) => (
                    <SelectItem key={state} value={state}>
                      {stateLabels[state]}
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
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="sr-only">Anomaly type</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {tenantAnomalyTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {tenantAnomalyTypeLabels[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" variant="outline">
          <Filter className="mr-2 h-4 w-4" /> Apply filters
        </Button>
      </form>
    </Form>
  );
};

export default AnomalyFilters;
