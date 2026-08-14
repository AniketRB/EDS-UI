/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Loader2, LockKeyhole, Save } from "lucide-react";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  useCreateTenantWorkUpdate,
  useUpdateTenantWorkUpdate,
} from "../hooks/useTenantWorkUpdates";
import { tenantWorkUpdateFormSchema } from "../schemas/tenantWorkUpdates.schemas";
import {
  buildTenantWorkUpdatePayload,
  getTenantWorkUpdateErrorMessage,
} from "../utils/tenantWorkUpdates.utils";

const defaultsFor = (item) => ({
  text: item?.text || "",
  sharedWithAdmin: item?.sharedWithAdmin ?? false,
  completed: item?.completed ?? true,
});

const TenantWorkUpdateDialog = ({ open, item, onOpenChange, onSaved }) => {
  const createMutation = useCreateTenantWorkUpdate();
  const updateMutation = useUpdateTenantWorkUpdate();
  const mutation = item ? updateMutation : createMutation;
  const form = useForm({
    resolver: zodResolver(tenantWorkUpdateFormSchema),
    defaultValues: defaultsFor(item),
  });
  const text = useWatch({ control: form.control, name: "text" }) || "";

  useEffect(() => {
    form.reset(defaultsFor(item));
  }, [form, item, open]);

  const changeOpen = (nextOpen) => {
    if (mutation.isPending) return;
    if (!nextOpen) {
      createMutation.reset();
      updateMutation.reset();
    }
    onOpenChange(nextOpen);
  };

  const submit = async (values) => {
    try {
      await mutation.mutateAsync({
        workUpdateId: item?.id,
        payload: buildTenantWorkUpdatePayload(values),
      });
      form.reset(defaultsFor(null));
      onSaved(
        item
          ? "Work update saved."
          : values.sharedWithAdmin
            ? "Shared work update created."
            : "Private work update created."
      );
      changeOpen(false);
    } catch {
      // Preserve private text in form memory only while the teacher corrects the request.
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{item ? "Edit your work update" : "Add a work update"}</DialogTitle>
          <DialogDescription>
            Teacher-owned entries are private by default and have no delete action.
          </DialogDescription>
        </DialogHeader>
        <Alert className="bg-muted/30"><LockKeyhole className="h-4 w-4" /><AlertTitle>Private by default</AlertTitle><AlertDescription>School administration receives this text only when you explicitly enable sharing.</AlertDescription></Alert>
        {mutation.isError ? (
          <Alert variant="destructive"><AlertCircle className="h-4 w-4" /><AlertTitle>Work update was not saved</AlertTitle><AlertDescription>{getTenantWorkUpdateErrorMessage(mutation.error)}</AlertDescription></Alert>
        ) : null}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-4" noValidate>
            <FormField control={form.control} name="text" render={({ field }) => <FormItem><FormLabel>Work update</FormLabel><FormControl><Textarea {...field} rows={8} maxLength={4000} disabled={mutation.isPending} placeholder="Record progress, next steps, or follow-up work." /></FormControl><FormDescription>{text.length}/4000 characters. No keyword index or search is created by this page.</FormDescription><FormMessage /></FormItem>} />
            <FormField control={form.control} name="sharedWithAdmin" render={({ field }) => <FormItem className="flex items-center justify-between rounded-lg border p-4"><div><FormLabel>Share with school administration</FormLabel><FormDescription>Off keeps this entry in your private OWN projection.</FormDescription></div><FormControl><Switch checked={field.value} onCheckedChange={field.onChange} disabled={mutation.isPending} /></FormControl></FormItem>} />
            <FormField control={form.control} name="completed" render={({ field }) => <FormItem className="flex items-center justify-between rounded-lg border p-4"><div><FormLabel>Completed</FormLabel><FormDescription>Turn off when follow-up remains in progress.</FormDescription></div><FormControl><Switch checked={field.value} onCheckedChange={field.onChange} disabled={mutation.isPending} /></FormControl></FormItem>} />
            <div className="flex justify-end"><Button type="submit" className="gap-2" disabled={mutation.isPending}>{mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{mutation.isPending ? "Saving..." : "Save work update"}</Button></div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default TenantWorkUpdateDialog;
