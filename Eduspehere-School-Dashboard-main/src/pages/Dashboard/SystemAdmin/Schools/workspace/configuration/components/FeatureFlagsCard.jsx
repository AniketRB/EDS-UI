/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { CircleCheck, Info, Loader2, Save, ShieldCheck } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { useUpdateSchoolConfiguration } from "../hooks/useSchoolConfiguration";
import { createFeatureFlagsFormSchema } from "../schemas/configuration.schemas";
import {
  buildChangedFeatures,
  canSetFeatureEnabled,
  filterRemovedFeatures,
  getFeatureLabel,
  toFeatureFormRows,
} from "../utils/configuration.utils";
import ConfigurationMutationStatus from "./ConfigurationMutationStatus";

const FeatureFlagsCard = ({
  schoolId,
  tenantMode = false,
  features,
  readOnly,
}) => {
  const visibleFeatures = useMemo(
    () => filterRemovedFeatures(features),
    [features],
  );
  const defaultValues = useMemo(
    () => ({ features: toFeatureFormRows(visibleFeatures) }),
    [visibleFeatures],
  );
  const schema = useMemo(
    () => createFeatureFlagsFormSchema(visibleFeatures),
    [visibleFeatures],
  );
  const form = useForm({ resolver: zodResolver(schema), defaultValues });
  const mutation = useUpdateSchoolConfiguration(schoolId, { tenantMode });

  useEffect(() => {
    form.reset(defaultValues);
  }, [defaultValues, form]);

  const submit = async ({ features: nextFeatures }) => {
    const changed = buildChangedFeatures(
      nextFeatures,
      form.formState.dirtyFields.features,
    );
    if (!changed.length) return;

    try {
      await mutation.mutateAsync({ values: [], features: changed });
    } catch {
      // Preserve attempted safe changes when the backend rejects the batch.
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Feature launch controls</CardTitle>
        <CardDescription>
          Review school-level capabilities and their backend launch-readiness
          status.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert className="bg-muted/30">
          <ShieldCheck className="h-4 w-4" />
          <AlertTitle>Finish setup before turning on features</AlertTitle>
          <AlertDescription>
            A feature can be turned on only after it is approved for launch and
            the school has completed the required setup.
          </AlertDescription>
        </Alert>

        {!visibleFeatures.length ? (
          <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
            The backend did not return any feature flags for this school.
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                {visibleFeatures.map((feature, index) => (
                  <FormField
                    key={feature.key}
                    control={form.control}
                    name={`features.${index}.enabled`}
                    render={({ field }) => {
                      const cannotEnable =
                        !(feature.canEnable ?? feature.launchReady) &&
                        !field.value;
                      const readinessLabel = !feature.launchReady
                        ? "Launch gated"
                        : !feature.dataReady
                          ? "Setup required"
                          : "Ready";
                      return (
                        <FormItem className="rounded-lg border p-4">
                          <div className="flex items-start justify-between gap-4">
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-medium">
                                  {getFeatureLabel(feature.key)}
                                </p>
                                <Badge
                                  variant={
                                    (feature.canEnable ?? feature.launchReady)
                                      ? "default"
                                      : "secondary"
                                  }
                                >
                                  {readinessLabel}
                                </Badge>
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {feature.description}
                              </p>
                              {feature.readiness?.missing?.length ? (
                                <div className="space-y-1 text-xs text-amber-700">
                                  {feature.readiness.missing.map((missing) => (
                                    <p
                                      key={missing}
                                      className="flex items-start gap-1"
                                    >
                                      <Info className="mt-0.5 h-3 w-3 shrink-0" />
                                      {missing}
                                    </p>
                                  ))}
                                </div>
                              ) : (feature.canEnable ?? feature.launchReady) ? (
                                <p className="flex items-center gap-1 text-xs text-emerald-700">
                                  <CircleCheck className="h-3 w-3" /> Required
                                  school data is ready.
                                </p>
                              ) : cannotEnable ? (
                                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Info className="h-3 w-3" /> Platform launch
                                  approval is still required.
                                </p>
                              ) : null}
                            </div>
                            <FormControl>
                              <Switch
                                checked={field.value}
                                onCheckedChange={(nextEnabled) => {
                                  if (
                                    canSetFeatureEnabled(feature, nextEnabled)
                                  ) {
                                    field.onChange(nextEnabled);
                                  }
                                }}
                                disabled={
                                  readOnly || mutation.isPending || cannotEnable
                                }
                                aria-label={`Toggle ${getFeatureLabel(feature.key)}`}
                              />
                            </FormControl>
                          </div>
                          <FormMessage className="mt-2" />
                        </FormItem>
                      );
                    }}
                  />
                ))}
              </div>
              <ConfigurationMutationStatus
                mutation={mutation}
                successMessage="Feature controls saved."
              />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  className="gap-2"
                  disabled={
                    readOnly || mutation.isPending || !form.formState.isDirty
                  }
                >
                  {mutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {mutation.isPending
                    ? "Saving features..."
                    : "Save feature changes"}
                </Button>
              </div>
            </form>
          </Form>
        )}
      </CardContent>
    </Card>
  );
};

export default FeatureFlagsCard;
