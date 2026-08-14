/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Loader2, Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useAddTenantHousePoints } from "../hooks/useTenantHonourBoard";
import { tenantHousePointsSchema } from "../schemas/tenantHonourBoard.schemas";
import {
  buildTenantHousePointsPayload,
  getHousePointsNotice,
  getTenantHonourBoardErrorMessage,
} from "../utils/tenantHonourBoard.utils";

const defaults = { points: 1, reason: "" };

const AddHousePointsDialog = ({ house, onCompleted }) => {
  const [open, setOpen] = useState(false);
  const mutation = useAddTenantHousePoints();
  const form = useForm({
    resolver: zodResolver(tenantHousePointsSchema),
    defaultValues: defaults,
  });

  const changeOpen = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) {
      form.reset(defaults);
      mutation.reset();
    }
  };

  const submit = async (values) => {
    try {
      const result = await mutation.mutateAsync({
        houseId: house.id,
        payload: buildTenantHousePointsPayload(values),
      });
      onCompleted(getHousePointsNotice(result));
      changeOpen(false);
    } catch {
      // Preserve the validated action and idempotency key for a safe retry.
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="gap-2">
          <Plus className="h-4 w-4" /> Add points
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add culture points to {house.name}</DialogTitle>
          <DialogDescription>
            Record a positive, auditable contribution to the House Cup.
          </DialogDescription>
        </DialogHeader>

        <Alert className="bg-muted/30">
          <ShieldCheck className="h-4 w-4" />
          <AlertTitle>House points do not affect Growth</AlertTitle>
          <AlertDescription>
            This changes only the House total. It never creates Growth evidence
            and never changes a student Growth score.
          </AlertDescription>
        </Alert>

        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>House points were not recorded</AlertTitle>
            <AlertDescription>
              {getTenantHonourBoardErrorMessage(mutation.error)} Confirm again
              to retry the same action safely.
            </AlertDescription>
          </Alert>
        ) : null}

        <Form {...form}>
          <form
            className="space-y-4"
            noValidate
            onSubmit={form.handleSubmit(submit)}
          >
            <FormField
              control={form.control}
              name="points"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Points to add</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min="1"
                      max="10000"
                      step="1"
                      inputMode="numeric"
                      disabled={mutation.isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    Positive additions only; corrections remain visible in the
                    audit history.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Culture contribution</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={4}
                      maxLength={500}
                      placeholder="For example: House-led campus cleanliness drive"
                      disabled={mutation.isPending}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    {field.value.trim().length}/500 characters
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => changeOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="gap-2"
                disabled={mutation.isPending}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {mutation.isPending ? "Recording..." : "Confirm points"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default AddHousePointsDialog;
