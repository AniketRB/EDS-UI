/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { Loader2, Save } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { routes } from "@/utils/app.constants";
import { useUpdateSchoolConfiguration } from "../hooks/useSchoolConfiguration";
import { createConfigurationValuesFormSchema } from "../schemas/configuration.schemas";
import {
  buildChangedConfigurationValues,
  toConfigurationFormRows,
} from "../utils/configuration.utils";
import ConfigurationMutationStatus from "./ConfigurationMutationStatus";
import TypedConfigurationField from "./TypedConfigurationField";

const ConfigurationGroupCard = ({
  schoolId,
  tenantMode = false,
  group,
  readOnly,
}) => {
  const mutation = useUpdateSchoolConfiguration(schoolId, { tenantMode });
  const defaultValues = useMemo(
    () => ({ values: toConfigurationFormRows(group.items) }),
    [group.items],
  );
  const schema = useMemo(
    () => createConfigurationValuesFormSchema(group.items),
    [group.items],
  );
  const form = useForm({ resolver: zodResolver(schema), defaultValues });
  const academicSetupHref = tenantMode
    ? routes.TENANT.routes.academicSetup.path
    : routes.SYSTEM_ADMIN.routes.schoolWorkspace.routes.academicSetup.getPath(
        schoolId,
      );

  useEffect(() => {
    form.reset(defaultValues);
  }, [defaultValues, form]);

  const submit = async ({ values }) => {
    const changed = buildChangedConfigurationValues(
      values,
      form.formState.dirtyFields.values,
    );
    if (!changed.length) return;

    try {
      await mutation.mutateAsync({ values: changed, features: [] });
    } catch {
      // Keep dirty values available for correction after a backend rejection.
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{group.title}</CardTitle>
        <CardDescription>{group.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
            {group.items.map((item, index) => (
              <TypedConfigurationField
                key={item.key}
                control={form.control}
                index={index}
                item={item}
                disabled={readOnly || mutation.isPending}
                academicSetupHref={academicSetupHref}
              />
            ))}
            <ConfigurationMutationStatus
              mutation={mutation}
              successMessage={`${group.title} saved.`}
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
                {mutation.isPending ? "Saving..." : "Save group"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};

export default ConfigurationGroupCard;
