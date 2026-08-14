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
import { useForm } from "react-hook-form";
import {
  tenantAuditActions,
  tenantAuditFilterDefaults,
  tenantAuditFilterSchema,
} from "../schemas/tenantAudit.schemas";

const TenantAuditFilters = ({ onApply, onClear, canClear, isFetching }) => {
  const form = useForm({
    resolver: zodResolver(tenantAuditFilterSchema),
    defaultValues: tenantAuditFilterDefaults,
  });

  const clear = () => {
    form.reset(tenantAuditFilterDefaults);
    onClear();
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onApply)} className="space-y-3" noValidate>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <FormField
            control={form.control}
            name="action"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Action</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="All actions" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="ALL">All actions</SelectItem>
                    {tenantAuditActions.map((action) => (
                      <SelectItem key={action} value={action}>{action}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="entityType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Entity type</FormLabel>
                <FormControl>
                  <Input {...field} maxLength={120} placeholder="Example: ConfigValue" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="from"
            render={({ field }) => (
              <FormItem>
                <FormLabel>From</FormLabel>
                <FormControl><Input {...field} type="datetime-local" /></FormControl>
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
                <FormControl><Input {...field} type="datetime-local" /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" className="gap-2" onClick={clear} disabled={(!canClear && !form.formState.isDirty) || isFetching}>
            <X className="h-4 w-4" /> Clear
          </Button>
          <Button type="submit" variant="outline" className="gap-2" disabled={isFetching}>
            {isFetching ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Filter className="h-4 w-4" />}
            Apply filters
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default TenantAuditFilters;
