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
import { Filter, RefreshCw, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { tenantAnnouncementFilterSchema } from "../schemas/tenantAnnouncements.schemas";
import {
  tenantAnnouncementFilterDefaults,
  tenantAnnouncementPriorityLabels,
  tenantAnnouncementTargetLabels,
} from "../utils/tenantAnnouncements.utils";

const TenantAnnouncementFilters = ({
  onApply,
  onClear,
  hasAppliedFilters,
  isFetching,
}) => {
  const form = useForm({
    resolver: zodResolver(tenantAnnouncementFilterSchema),
    defaultValues: tenantAnnouncementFilterDefaults,
  });
  const clear = () => {
    form.reset(tenantAnnouncementFilterDefaults);
    onClear();
  };
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onApply)} className="space-y-3" noValidate>
        <div className="grid gap-3 md:grid-cols-3">
          <FormField control={form.control} name="state" render={({ field }) => (
            <FormItem><FormLabel>State</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value="ALL">All states</SelectItem><SelectItem value="ACTIVE">Active</SelectItem><SelectItem value="EXPIRED">Expired</SelectItem></SelectContent></Select><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="target" render={({ field }) => (
            <FormItem><FormLabel>Audience</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value="ALL">All audiences</SelectItem>{Object.entries(tenantAnnouncementTargetLabels).filter(([value]) => value !== "ALL").map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="priority" render={({ field }) => (
            <FormItem><FormLabel>Priority</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent><SelectItem value="ALL">All priorities</SelectItem>{Object.entries(tenantAnnouncementPriorityLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>
          )} />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" className="gap-2" onClick={clear} disabled={(!hasAppliedFilters && !form.formState.isDirty) || isFetching}><X className="h-4 w-4" /> Clear</Button>
          <Button type="submit" variant="outline" className="gap-2" disabled={isFetching}>{isFetching ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Filter className="h-4 w-4" />} Apply filters</Button>
        </div>
      </form>
    </Form>
  );
};

export default TenantAnnouncementFilters;
