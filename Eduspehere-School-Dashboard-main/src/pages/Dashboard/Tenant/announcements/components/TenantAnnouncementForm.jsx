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
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertCircle,
  Clock3,
  Loader2,
  Megaphone,
  UsersRound,
} from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import {
  usePublishTenantAnnouncement,
  useTenantAnnouncementClassSections,
} from "../hooks/useTenantAnnouncements";
import { tenantAnnouncementFormSchema } from "../schemas/tenantAnnouncements.schemas";
import {
  buildTenantAnnouncementPayload,
  getTenantAnnouncementErrorMessage,
  getTenantAnnouncementPublishNotice,
  tenantAnnouncementFormDefaults,
  tenantAnnouncementPriorityLabels,
  tenantAnnouncementTargetLabels,
} from "../utils/tenantAnnouncements.utils";

const formDefaults = () => ({
  ...tenantAnnouncementFormDefaults,
  classSectionIds: [],
});

const TenantAnnouncementForm = ({ onPublished }) => {
  const mutation = usePublishTenantAnnouncement();
  const form = useForm({
    resolver: zodResolver(tenantAnnouncementFormSchema),
    defaultValues: formDefaults(),
  });
  const target = useWatch({ control: form.control, name: "target" });
  const priority = useWatch({ control: form.control, name: "priority" });
  const title = useWatch({ control: form.control, name: "title" }) || "";
  const body = useWatch({ control: form.control, name: "body" }) || "";
  const classesQuery = useTenantAnnouncementClassSections(
    target === "SPECIFIC_CLASS"
  );

  const submit = async (values) => {
    try {
      const result = await mutation.mutateAsync(
        buildTenantAnnouncementPayload(values)
      );
      onPublished(getTenantAnnouncementPublishNotice(result));
      form.reset(formDefaults());
    } catch {
      // Keep the exact form values so a retry reuses the same request key.
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Publish an announcement</CardTitle>
        <CardDescription>
          Publishing is immediate. The same request key is reused if this exact
          form must be retried after an uncertain response.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert className="bg-muted/30">
          <Clock3 className="h-4 w-4" />
          <AlertTitle>Announcements are published now</AlertTitle>
          <AlertDescription>
            Announcements cannot be scheduled or deleted. Add an expiry date if
            you want one to stop appearing automatically.
          </AlertDescription>
        </Alert>

        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Announcement was not published</AlertTitle>
            <AlertDescription>
              {getTenantAnnouncementErrorMessage(mutation.error)} Your form remains
              intact for a retry.
            </AlertDescription>
          </Alert>
        ) : null}

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(submit)}
            className="space-y-5"
            noValidate
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="target"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Audience</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        if (value !== "SPECIFIC_CLASS") {
                          form.setValue("classSectionIds", [], {
                            shouldValidate: true,
                          });
                        }
                      }}
                      disabled={mutation.isPending}
                    >
                      <FormControl>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(tenantAnnouncementTargetLabels).map(
                          ([value, label]) => (
                            <SelectItem key={value} value={value}>{label}</SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={mutation.isPending}
                    >
                      <FormControl>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Object.entries(tenantAnnouncementPriorityLabels).map(
                          ([value, label]) => (
                            <SelectItem key={value} value={value}>{label}</SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      Urgent announcements require recipient acknowledgement.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {priority === "URGENT" ? (
              <Alert className="border-amber-200 bg-amber-50 text-amber-950">
                <UsersRound className="h-4 w-4" />
                <AlertTitle>Acknowledgement required</AlertTitle>
                <AlertDescription>
                  Recipients will see this as urgent and will be asked to
                  acknowledge it.
                </AlertDescription>
              </Alert>
            ) : null}

            {target === "SPECIFIC_CLASS" ? (
              <FormField
                control={form.control}
                name="classSectionIds"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Class sections</FormLabel>
                    {classesQuery.isLoading ? (
                      <div className="flex items-center gap-2 rounded-lg border p-4 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading active
                        classes...
                      </div>
                    ) : null}
                    {classesQuery.isError ? (
                      <Alert variant="destructive">
                        <AlertCircle className="h-4 w-4" />
                        <AlertTitle>Class directory unavailable</AlertTitle>
                        <AlertDescription className="space-y-3">
                          <p>Active class sections could not be loaded.</p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => classesQuery.refetch()}
                          >
                            Try again
                          </Button>
                        </AlertDescription>
                      </Alert>
                    ) : null}
                    {!classesQuery.isLoading &&
                    !classesQuery.isError &&
                    !classesQuery.data?.length ? (
                      <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                        No active class sections are available.
                      </div>
                    ) : null}
                    {classesQuery.data?.length ? (
                      <div className="grid gap-2 rounded-lg border p-3 md:grid-cols-2">
                        {classesQuery.data.map((item) => {
                          const checked = field.value.includes(item.id);
                          return (
                            <label
                              key={item.id}
                              htmlFor={`announcement-class-${item.id}`}
                              className="flex cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-muted/50"
                            >
                              <Checkbox
                                id={`announcement-class-${item.id}`}
                                checked={checked}
                                onCheckedChange={(nextChecked) =>
                                  field.onChange(
                                    nextChecked
                                      ? [...field.value, item.id]
                                      : field.value.filter((id) => id !== item.id)
                                  )
                                }
                                disabled={mutation.isPending}
                              />
                              <span className="min-w-0 text-sm">
                                <span className="block font-medium">{item.displayName}</span>
                                <span className="text-xs text-muted-foreground">
                                  {item.academicYearName}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : null}
                    <FormDescription>
                      Only active class sections in this school are eligible.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}

            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      maxLength={180}
                      disabled={mutation.isPending}
                      placeholder="School announcement title"
                    />
                  </FormControl>
                  <FormDescription>{title.length}/180 characters</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="body"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Announcement</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={7}
                      maxLength={5000}
                      disabled={mutation.isPending}
                      placeholder="Write the message recipients should receive."
                    />
                  </FormControl>
                  <FormDescription>{body.length}/5000 characters</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="expiresAt"
              render={({ field }) => (
                <FormItem className="max-w-md">
                  <FormLabel>Expiry (optional)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="datetime-local"
                      disabled={mutation.isPending}
                    />
                  </FormControl>
                  <FormDescription>
                    Must be in the future and no more than one year away.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                className="gap-2"
                disabled={mutation.isPending || classesQuery.isLoading}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Megaphone className="h-4 w-4" />
                )}
                {mutation.isPending ? "Publishing..." : "Publish now"}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};

export default TenantAnnouncementForm;
