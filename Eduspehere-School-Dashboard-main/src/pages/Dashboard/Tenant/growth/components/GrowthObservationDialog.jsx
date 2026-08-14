/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Textarea } from "@/components/ui/textarea";
import {
  AlertCircle,
  CircleAlert,
  Loader2,
  MessageSquarePlus,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { tenantGrowthObservationSchema } from "../schemas/tenantGrowth.schemas";
import {
  useCreateTenantGrowthObservation,
  useTenantGrowthObservationTags,
} from "../hooks/useTenantGrowth";
import { getTenantGrowthErrorMessage } from "../utils/tenantGrowth.utils";

const GrowthObservationDialog = ({ student, disabled, onCompleted }) => {
  const [open, setOpen] = useState(false);
  const [tagView, setTagView] = useState("PRAISE");
  const tagsQuery = useTenantGrowthObservationTags(open);
  const mutation = useCreateTenantGrowthObservation(
    student.studentId,
    student.studentUserId ?? student.userId,
  );
  const form = useForm({
    resolver: zodResolver(tenantGrowthObservationSchema),
    defaultValues: {
      studentId: student.studentId,
      tagIds: [],
      feedback: "",
      rating: 5,
    },
  });

  const changeOpen = (nextOpen) => {
    if (mutation.isPending) return;
    setOpen(nextOpen);
    if (!nextOpen) {
      mutation.reset();
      setTagView("PRAISE");
      form.reset({
        studentId: student.studentId,
        tagIds: [],
        feedback: "",
        rating: 5,
      });
    }
  };

  const submit = async (values) => {
    try {
      const result = await mutation.mutateAsync(values);
      onCompleted({
        title: "Observation recorded",
        message: result?.weighted
          ? "The observation has been added to the student’s Growth evidence."
          : "The observation was saved for context but will not affect the Growth calculation.",
      });
      changeOpen(false);
    } catch {
      // Keep the form and safe backend error visible.
    }
  };

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" className="gap-2" disabled={disabled}>
          <MessageSquarePlus className="h-4 w-4" /> Add observation
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add a Growth observation</DialogTitle>
          <DialogDescription>
            Capture focused feedback for {student.fullName}. Select all
            categories that apply, then rate the observed outcome from 0 to 10.
          </DialogDescription>
        </DialogHeader>

        {tagsQuery.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Observation tags are unavailable</AlertTitle>
            <AlertDescription className="space-y-3">
              <p>{getTenantGrowthErrorMessage(tagsQuery.error)}</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => tagsQuery.refetch()}
              >
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Observation was not saved</AlertTitle>
            <AlertDescription>
              {getTenantGrowthErrorMessage(mutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(submit)}
            className="space-y-5"
            noValidate
          >
            <input type="hidden" {...form.register("studentId")} />
            <FormField
              control={form.control}
              name="tagIds"
              render={({ field }) => (
                <FormItem>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <FormLabel>Observation categories</FormLabel>
                    <Badge variant="outline">
                      {field.value.length} selected
                    </Badge>
                  </div>
                  <FormDescription>
                    Choose every category that applies. Use the two focused
                    groups to avoid scanning the full list at once.
                  </FormDescription>
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-1">
                    <Button
                      type="button"
                      variant={tagView === "PRAISE" ? "default" : "ghost"}
                      className="gap-2"
                      onClick={() => setTagView("PRAISE")}
                    >
                      <Sparkles className="h-4 w-4" /> Strengths
                    </Button>
                    <Button
                      type="button"
                      variant={tagView === "CONCERN" ? "destructive" : "ghost"}
                      className="gap-2"
                      onClick={() => setTagView("CONCERN")}
                    >
                      <CircleAlert className="h-4 w-4" /> Concerns
                    </Button>
                  </div>
                  <FormControl>
                    <div
                      className="grid max-h-52 gap-2 overflow-y-auto rounded-xl border p-3 sm:grid-cols-2"
                      role="group"
                      aria-label={
                        tagView === "PRAISE"
                          ? "Strength observation tags"
                          : "Concern observation tags"
                      }
                    >
                      {(tagsQuery.data ?? [])
                        .filter((tag) => tag.type === tagView)
                        .map((tag) => {
                          const checked = field.value.includes(tag.id);
                          return (
                            <label
                              key={tag.id}
                              className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
                            >
                              <Checkbox
                                checked={checked}
                                disabled={
                                  tagsQuery.isPending ||
                                  mutation.isPending ||
                                  (!checked && field.value.length >= 10)
                                }
                                onCheckedChange={(nextChecked) => {
                                  if (!nextChecked) {
                                    field.onChange(
                                      field.value.filter(
                                        (tagId) => tagId !== tag.id,
                                      ),
                                    );
                                    return;
                                  }
                                  const currentTypes = new Set(
                                    field.value
                                      .map(
                                        (tagId) =>
                                          tagsQuery.data?.find(
                                            (item) => item.id === tagId,
                                          )?.type,
                                      )
                                      .filter(Boolean),
                                  );
                                  field.onChange(
                                    currentTypes.size &&
                                      !currentTypes.has(tag.type)
                                      ? [tag.id]
                                      : [...field.value, tag.id],
                                  );
                                }}
                              />
                              <span className="min-w-0 flex-1 font-medium leading-5">
                                {tag.label}
                              </span>
                            </label>
                          );
                        })}
                    </div>
                  </FormControl>
                  {field.value.length ? (
                    <div
                      className="flex flex-wrap gap-1.5"
                      aria-label="Selected tags"
                    >
                      {field.value.map((tagId) => {
                        const tag = tagsQuery.data?.find(
                          (item) => item.id === tagId,
                        );
                        return tag ? (
                          <Badge
                            key={tag.id}
                            variant={
                              tag.type === "CONCERN"
                                ? "destructive"
                                : "secondary"
                            }
                          >
                            {tag.label}
                          </Badge>
                        ) : null;
                      })}
                    </div>
                  ) : null}
                  {field.value.length ? (
                    <div className="rounded-xl border bg-muted/20 p-3 text-sm text-muted-foreground">
                      The selected tags and rating become bounded Growth
                      evidence. Concerns add escalation context but never deduct
                      points directly.
                    </div>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="rating"
              render={({ field }) => (
                <FormItem className="rounded-xl border bg-muted/20 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <FormLabel>Observation rating</FormLabel>
                      <FormDescription>
                        0 is a significant concern, 5 is neutral, and 10 is an
                        exceptional outcome.
                      </FormDescription>
                    </div>
                    <output
                      htmlFor="observation-rating"
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground"
                    >
                      {field.value}
                    </output>
                  </div>
                  <FormControl>
                    <input
                      id="observation-rating"
                      type="range"
                      min="0"
                      max="10"
                      step="1"
                      value={field.value}
                      onChange={(event) =>
                        field.onChange(Number(event.target.value))
                      }
                      disabled={mutation.isPending}
                      aria-valuetext={`${field.value} out of 10`}
                      className="mt-3 h-2 w-full cursor-pointer accent-primary disabled:cursor-not-allowed"
                    />
                  </FormControl>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>0 · Significant concern</span>
                    <span>5 · Neutral</span>
                    <span>10 · Exceptional</span>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="feedback"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Feedback</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={4}
                      maxLength={1000}
                      required
                      aria-required="true"
                      placeholder="Describe the specific behaviour, effort, or outcome you observed."
                      disabled={mutation.isPending}
                    />
                  </FormControl>
                  <FormDescription>
                    Required · {field.value.length}/1000 characters
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => changeOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  tagsQuery.isPending || tagsQuery.isError || mutation.isPending
                }
              >
                {mutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                {mutation.isPending ? "Saving..." : "Record observation"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export default GrowthObservationDialog;
