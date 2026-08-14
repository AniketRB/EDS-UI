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
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import {
  ownWorkUpdateFilterSchema,
  sharedWorkUpdateFilterSchema,
} from "../schemas/tenantWorkUpdates.schemas";
import {
  getTenantWorkUpdateFilterDefaults,
  tenantWorkUpdateModes,
} from "../utils/tenantWorkUpdates.utils";

const TenantWorkUpdateFilters = ({ mode, onApply, onClear, hasAppliedFilters, isFetching }) => {
  const defaults = useMemo(() => getTenantWorkUpdateFilterDefaults(mode), [mode]);
  const form = useForm({
    resolver: zodResolver(
      mode === tenantWorkUpdateModes.SHARED_ONLY
        ? sharedWorkUpdateFilterSchema
        : ownWorkUpdateFilterSchema
    ),
    defaultValues: defaults,
  });
  const clear = () => {
    form.reset(defaults);
    onClear();
  };
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onApply)} className="space-y-3" noValidate>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {mode === tenantWorkUpdateModes.SHARED_ONLY ? (
            <FormField control={form.control} name="teacherName" render={({ field }) => <FormItem><FormLabel>Teacher name</FormLabel><FormControl><Input {...field} maxLength={160} placeholder="Filter by teacher name" /></FormControl><FormMessage /></FormItem>} />
          ) : (
            <FormField control={form.control} name="completed" render={({ field }) => <FormItem><FormLabel>Completion</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value="ALL">All updates</SelectItem><SelectItem value="true">Completed</SelectItem><SelectItem value="false">In progress</SelectItem></SelectContent></Select><FormMessage /></FormItem>} />
          )}
          <FormField control={form.control} name="from" render={({ field }) => <FormItem><FormLabel>From</FormLabel><FormControl><Input {...field} type="datetime-local" /></FormControl><FormMessage /></FormItem>} />
          <FormField control={form.control} name="to" render={({ field }) => <FormItem><FormLabel>To</FormLabel><FormControl><Input {...field} type="datetime-local" /></FormControl><FormMessage /></FormItem>} />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" className="gap-2" onClick={clear} disabled={(!hasAppliedFilters && !form.formState.isDirty) || isFetching}><X className="h-4 w-4" /> Clear</Button>
          <Button type="submit" variant="outline" className="gap-2" disabled={isFetching}>{isFetching ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Filter className="h-4 w-4" />} Apply filters</Button>
        </div>
      </form>
    </Form>
  );
};

export default TenantWorkUpdateFilters;
