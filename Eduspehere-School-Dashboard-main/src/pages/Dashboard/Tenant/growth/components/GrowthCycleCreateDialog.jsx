/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { CalendarPlus, Info, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useCreateTenantGrowthCycle } from "../hooks/useTenantGrowth";
import { tenantGrowthCycleCreateSchema } from "../schemas/tenantGrowth.schemas";
import {
  getTenantGrowthCycleEndDate,
  getTenantGrowthErrorMessage,
} from "../utils/tenantGrowth.utils";

const initialValues = {
  academicYearId: "",
  academicTermId: "",
  startsOn: "",
};

const isoDate = (value) =>
  typeof value === "string" ? value.slice(0, 10) : "";

const GrowthCycleCreateDialog = ({ academicYears, disabled, onCreated }) => {
  const [open, setOpen] = useState(false);
  const mutation = useCreateTenantGrowthCycle();
  const availableYears = useMemo(
    () => academicYears.filter((year) => !year.isLocked),
    [academicYears],
  );
  const form = useForm({
    resolver: zodResolver(tenantGrowthCycleCreateSchema),
    defaultValues: initialValues,
  });
  const academicYearId = useWatch({
    control: form.control,
    name: "academicYearId",
  });
  const academicTermId = useWatch({
    control: form.control,
    name: "academicTermId",
  });
  const startsOn = useWatch({ control: form.control, name: "startsOn" });
  const selectedYear = availableYears.find(
    (year) => year.id === academicYearId,
  );
  const selectedTerm = selectedYear?.terms?.find(
    (term) => term.id === academicTermId,
  );
  const boundary = selectedTerm ?? selectedYear;
  const endsOn = getTenantGrowthCycleEndDate(startsOn);
  const fitsBoundary = Boolean(
    startsOn &&
    endsOn &&
    boundary &&
    startsOn >= isoDate(boundary.startsOn) &&
    endsOn <= isoDate(boundary.endsOn),
  );

  useEffect(() => {
    if (!open || form.getValues("academicYearId") || !availableYears.length)
      return;
    const preferred =
      availableYears.find((year) => year.isCurrent) ?? availableYears[0];
    form.setValue("academicYearId", preferred.id, { shouldValidate: true });
  }, [availableYears, form, open]);

  const changeOpen = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) {
      form.reset(initialValues);
      mutation.reset();
    }
  };

  const submit = async (values) => {
    if (!fitsBoundary) return;
    try {
      const cycle = await mutation.mutateAsync(values);
      onCreated?.(cycle);
      changeOpen(false);
    } catch {
      // Keep the values available for correction after a server rejection.
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          className="gap-2"
          disabled={disabled || !availableYears.length}
        >
          <CalendarPlus className="h-4 w-4" /> New cycle
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Schedule a Growth cycle</DialogTitle>
          <DialogDescription>
            Choose the first day. The server creates a protected 15-day cycle
            and derives its status.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
            <FormField
              control={form.control}
              name="academicYearId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Academic year</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                      form.setValue("academicTermId", "");
                      form.setValue("startsOn", "");
                    }}
                    disabled={mutation.isPending}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select an unlocked year" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {availableYears.map((year) => (
                        <SelectItem key={year.id} value={year.id}>
                          {year.name}
                          {year.isCurrent ? " · Current" : ""}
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
              name="academicTermId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Academic term{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </FormLabel>
                  <Select
                    value={field.value || "NO_TERM"}
                    onValueChange={(value) => {
                      field.onChange(value === "NO_TERM" ? "" : value);
                      form.setValue("startsOn", "");
                    }}
                    disabled={mutation.isPending || !selectedYear}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Use the full academic year" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="NO_TERM">
                        No term · Full academic year
                      </SelectItem>
                      {(selectedYear?.terms ?? []).map((term) => (
                        <SelectItem key={term.id} value={term.id}>
                          {term.name}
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
              name="startsOn"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Cycle starts</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      min={isoDate(boundary?.startsOn)}
                      max={isoDate(boundary?.endsOn)}
                      disabled={mutation.isPending || !boundary}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {startsOn ? (
              <Alert
                className={
                  fitsBoundary ? "bg-muted/30" : "border-amber-300 bg-amber-50"
                }
              >
                <Info className="h-4 w-4" />
                <AlertDescription>
                  {fitsBoundary
                    ? `This cycle runs from ${startsOn} through ${endsOn}, inclusive.`
                    : "The complete 15-day cycle must fit inside the selected year or term."}
                </AlertDescription>
              </Alert>
            ) : null}

            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertDescription>
                  {getTenantGrowthErrorMessage(mutation.error)}
                </AlertDescription>
              </Alert>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => changeOpen(false)}
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={mutation.isPending || !fitsBoundary}
                className="gap-2"
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CalendarPlus className="h-4 w-4" />
                )}
                {mutation.isPending ? "Creating..." : "Create cycle"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default GrowthCycleCreateDialog;
