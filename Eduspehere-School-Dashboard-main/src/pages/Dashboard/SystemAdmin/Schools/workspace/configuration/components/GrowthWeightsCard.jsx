/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { AlertTriangle, Loader2, Save } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useUpdateSchoolConfiguration } from "../hooks/useSchoolConfiguration";
import {
  growthWeightKeys,
  growthWeightsFormSchema,
} from "../schemas/configuration.schemas";
import {
  getConfigurationLabel,
  getGrowthWeightTotal,
  isConfigurationValueRedacted,
  toConfigurationFormRows,
} from "../utils/configuration.utils";
import ConfigurationMutationStatus from "./ConfigurationMutationStatus";

const GrowthWeightsCard = ({ schoolId, tenantMode = false, items, readOnly }) => {
  const orderedItems = useMemo(
    () =>
      growthWeightKeys
        .map((key) => items.find((item) => item.key === key))
        .filter(Boolean),
    [items]
  );
  const defaultValues = useMemo(
    () => ({ values: toConfigurationFormRows(orderedItems) }),
    [orderedItems]
  );
  const form = useForm({
    resolver: zodResolver(growthWeightsFormSchema),
    defaultValues,
  });
  const mutation = useUpdateSchoolConfiguration(schoolId, { tenantMode });
  const values = useWatch({ control: form.control, name: "values" }) ?? [];
  const total = getGrowthWeightTotal(values);
  const isComplete = orderedItems.length === growthWeightKeys.length;
  const hasRedactedValue = orderedItems.some(isConfigurationValueRedacted);

  useEffect(() => {
    form.reset(defaultValues);
  }, [defaultValues, form]);

  const submit = async ({ values: nextValues }) => {
    try {
      await mutation.mutateAsync({ values: nextValues, features: [] });
    } catch {
      // Keep all weights together so the user can correct the atomic batch.
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Growth dimension weights</CardTitle>
        <CardDescription>
          These four values are validated and saved as one atomic batch. Their total
          must remain exactly 1.00.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!isComplete || hasRedactedValue ? (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>
              {hasRedactedValue
                ? "A Growth weight is hidden"
                : "Growth weights are incomplete"}
            </AlertTitle>
            <AlertDescription>
              {hasRedactedValue
                ? "Growth weights cannot be viewed or changed while one of the saved values is hidden."
                : "Add all four Growth weights before editing this group."}
            </AlertDescription>
          </Alert>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                {orderedItems.map((item, index) => (
                  <FormField
                    key={item.key}
                    control={form.control}
                    name={`values.${index}.value`}
                    render={({ field }) => (
                      <FormItem className="rounded-lg border p-4">
                        <FormLabel>
                          {getConfigurationLabel(item.key).replace(/^Weights /, "")}
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="0"
                            max="1"
                            step="0.01"
                            value={field.value ?? ""}
                            onChange={(event) =>
                              field.onChange(
                                event.target.value === ""
                                  ? ""
                                  : Number(event.target.value)
                              )
                            }
                            disabled={readOnly || mutation.isPending || !item.editable}
                          />
                        </FormControl>
                        <FormDescription>{item.description}</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
              <div className="flex flex-col gap-3 rounded-lg bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium">Current total</p>
                  <p
                    className={`text-sm ${
                      Math.abs(total - 1) < 0.000001
                        ? "text-emerald-700"
                        : "text-destructive"
                    }`}
                    aria-live="polite"
                  >
                    {total.toFixed(2)} ({Math.round(total * 100)}%)
                  </p>
                </div>
                <Button
                  type="submit"
                  size="sm"
                  className="gap-2"
                  disabled={readOnly || mutation.isPending || !form.formState.isDirty}
                >
                  {mutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {mutation.isPending ? "Saving weights..." : "Save all weights"}
                </Button>
              </div>
              {form.formState.errors.values?.message ? (
                <p className="text-sm font-medium text-destructive" role="alert">
                  {form.formState.errors.values.message}
                </p>
              ) : null}
              <ConfigurationMutationStatus
                mutation={mutation}
                successMessage="All four Growth weights were saved together."
              />
            </form>
          </Form>
        )}
      </CardContent>
    </Card>
  );
};

export default GrowthWeightsCard;
