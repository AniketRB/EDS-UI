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
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, Save } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useOutletContext } from "react-router-dom";
import { useUpdateSchoolProfile } from "../../hooks/useSystemAdminSchools";
import { schoolProfileSchema } from "../../schemas/school.schemas";
import {
  buildDirtySchoolProfile,
  getApiErrorMessage,
  getSchoolProfileDefaults,
} from "../../utils/school.utils";

const TextField = ({ form, name, label, description, type = "text", ...inputProps }) => (
  <FormField
    control={form.control}
    name={name}
    render={({ field }) => (
      <FormItem>
        <FormLabel>{label}</FormLabel>
        <FormControl>
          <Input type={type} {...inputProps} {...field} value={field.value ?? ""} />
        </FormControl>
        {description ? <FormDescription>{description}</FormDescription> : null}
        <FormMessage />
      </FormItem>
    )}
  />
);

const SchoolProfile = () => {
  const { school, schoolId } = useOutletContext();
  const mutation = useUpdateSchoolProfile(schoolId);
  const form = useForm({
    resolver: zodResolver(schoolProfileSchema),
    defaultValues: getSchoolProfileDefaults(school),
  });

  useEffect(() => {
    form.reset(getSchoolProfileDefaults(school));
  }, [form, school]);

  const submitProfile = async (values) => {
    const profile = buildDirtySchoolProfile(
      values,
      form.formState.dirtyFields
    );

    if (!Object.keys(profile).length) return;

    try {
      await mutation.mutateAsync(profile);
      form.reset(values);
    } catch {
      // The mutation error is rendered below without discarding form input.
    }
  };

  const resetProfile = () => {
    form.reset(getSchoolProfileDefaults(school));
    mutation.reset();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>School profile</CardTitle>
        <CardDescription>
          Maintain optional school information after the tenant has been created.
          Identifiers such as code and slug remain backend-managed.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(submitProfile)} className="space-y-6">
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Profile was not saved</AlertTitle>
                <AlertDescription>{getApiErrorMessage(mutation.error)}</AlertDescription>
              </Alert>
            ) : null}

            {mutation.isSuccess && !form.formState.isDirty ? (
              <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <AlertTitle>Profile saved</AlertTitle>
                <AlertDescription>
                  The latest school profile is now available across the workspace.
                </AlertDescription>
              </Alert>
            ) : null}

            <section className="space-y-4" aria-labelledby="school-identity-heading">
              <div>
                <h2 id="school-identity-heading" className="font-semibold">
                  Identity
                </h2>
                <p className="text-sm text-muted-foreground">
                  Core information used to describe the school.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <TextField form={form} name="name" label="School name" />
                </div>
                <TextField form={form} name="board" label="Board" placeholder="CBSE, ICSE, State Board" />
                <TextField form={form} name="type" label="School type" placeholder="K-12, Higher Secondary" />
                <TextField form={form} name="category" label="Category" placeholder="Co-ed, Girls, Boys" />
                <TextField
                  form={form}
                  name="establishedYear"
                  label="Established year"
                  type="number"
                  min="1800"
                  max={new Date().getFullYear()}
                />
                <div className="md:col-span-2">
                  <TextField
                    form={form}
                    name="website"
                    label="Website"
                    type="url"
                    placeholder="https://school.example"
                  />
                </div>
              </div>
            </section>

            <section className="space-y-4 border-t pt-6" aria-labelledby="school-contact-heading">
              <div>
                <h2 id="school-contact-heading" className="font-semibold">
                  Contact and location
                </h2>
                <p className="text-sm text-muted-foreground">
                  Optional details used by platform and school administrators.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <TextField
                  form={form}
                  name="contactEmail"
                  label="Contact email"
                  type="email"
                  autoComplete="email"
                />
                <TextField
                  form={form}
                  name="contactPhone"
                  label="Contact phone"
                  type="tel"
                  autoComplete="tel"
                />
                <TextField
                  form={form}
                  name="whatsappPhone"
                  label="WhatsApp phone"
                  type="tel"
                />
                <TextField form={form} name="region" label="Region" placeholder="City, State" />
                <div className="md:col-span-2">
                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            value={field.value ?? ""}
                            className="min-h-24"
                            autoComplete="street-address"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </section>

            <section className="space-y-4 border-t pt-6" aria-labelledby="school-locale-heading">
              <div>
                <h2 id="school-locale-heading" className="font-semibold">
                  Locale
                </h2>
                <p className="text-sm text-muted-foreground">
                  Defaults used when displaying dates and school content.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <TextField
                  form={form}
                  name="timezone"
                  label="Timezone"
                  placeholder="Asia/Kolkata"
                />
                <TextField
                  form={form}
                  name="defaultLanguage"
                  label="Default language"
                  placeholder="en"
                />
              </div>
            </section>

            <div className="flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                onClick={resetProfile}
                disabled={mutation.isPending || !form.formState.isDirty}
              >
                <RotateCcw className="h-4 w-4" />
                Reset changes
              </Button>
              <Button
                type="submit"
                className="gap-2"
                disabled={mutation.isPending || !form.formState.isDirty}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {mutation.isPending ? "Saving..." : "Save profile"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};

export default SchoolProfile;
