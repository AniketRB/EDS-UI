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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
  Award,
  KeyRound,
  Loader2,
  Paperclip,
  Send,
} from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import {
  useSubmitTenantAchievement,
  useTenantAchievementCategories,
} from "../hooks/useTenantAchievements";
import { tenantAchievementSubmissionSchema } from "../schemas/tenantAchievements.schemas";
import {
  buildTenantAchievementSubmissionPayload,
  getTenantAchievementErrorMessage,
  getTenantAchievementSubmissionNotice,
  tenantAchievementSubmissionDefaults,
} from "../utils/tenantAchievements.utils";
import TenantAchievementStudentPicker from "./TenantAchievementStudentPicker";
import TenantMediaVaultDialog from "../../media-vault/components/TenantMediaVaultDialog";

const defaults = () => ({ ...tenantAchievementSubmissionDefaults });

const TenantAchievementSubmissionForm = ({ classes, onSubmitted }) => {
  const mutation = useSubmitTenantAchievement();
  const categoriesQuery = useTenantAchievementCategories();
  const [pendingValues, setPendingValues] = useState(null);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [selectedEvidence, setSelectedEvidence] = useState(null);
  const form = useForm({
    resolver: zodResolver(tenantAchievementSubmissionSchema),
    defaultValues: defaults(),
  });
  const classSectionId = useWatch({
    control: form.control,
    name: "classSectionId",
  });
  const pendingClass = classes.find(
    (item) => item.id === pendingValues?.classSectionId,
  );

  const changeConfirmation = (open) => {
    if (mutation.isPending) return;
    if (!open) {
      setPendingValues(null);
      mutation.reset();
    }
  };

  const confirm = async () => {
    try {
      const result = await mutation.mutateAsync(
        buildTenantAchievementSubmissionPayload(pendingValues),
      );
      onSubmitted(getTenantAchievementSubmissionNotice(result));
      form.reset(defaults());
      setSelectedEvidence(null);
      setPendingValues(null);
    } catch {
      // Keep exact evidence fields so an uncertain retry reuses the request key.
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Submit student evidence</CardTitle>
        <CardDescription>
          Class Teachers can create an evidence-backed record only for an active
          student in their current assigned class.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert className="bg-muted/30">
          <KeyRound className="h-4 w-4" />
          <AlertTitle>Before you submit</AlertTitle>
          <AlertDescription>
            Add evidence for a student in one of your current classes. We will
            check the class and enrolment details before saving it. Submitted
            achievements cannot be deleted. Points are awarded only after
            verification and remain traceable to this evidence record.
          </AlertDescription>
        </Alert>
        {categoriesQuery.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Achievement categories are unavailable</AlertTitle>
            <AlertDescription>
              {getTenantAchievementErrorMessage(categoriesQuery.error)}
            </AlertDescription>
          </Alert>
        ) : null}
        {categoriesQuery.isSuccess && !categoriesQuery.data.length ? (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>No active achievement categories</AlertTitle>
            <AlertDescription>
              A school administrator must enable at least one category before
              evidence can be submitted.
            </AlertDescription>
          </Alert>
        ) : null}
        <Form {...form}>
          <form
            className="space-y-5"
            noValidate
            onSubmit={form.handleSubmit((values) => {
              mutation.reset();
              setPendingValues(values);
            })}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="classSectionId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Current Class Teacher class</FormLabel>
                    <Select
                      value={field.value}
                      disabled={mutation.isPending}
                      onValueChange={(value) => {
                        field.onChange(value);
                        form.setValue("studentUserId", "", {
                          shouldValidate: true,
                        });
                      }}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a class" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {classes.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {getTenantTeachingClassLabel(item)}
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
                name="studentUserId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Active enrolled student</FormLabel>
                    <TenantAchievementStudentPicker
                      classSectionId={classSectionId}
                      value={field.value}
                      onChange={field.onChange}
                      disabled={mutation.isPending}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Achievement title</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={180}
                        disabled={mutation.isPending}
                        placeholder="Robotics showcase"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="categoryId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={mutation.isPending || categoriesQuery.isLoading}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a school category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(categoriesQuery.data ?? []).map((category) => (
                          <SelectItem key={category.id} value={category.id}>
                            {category.name} · {category.minPoints}–
                            {category.maxPoints} points
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      The school controls the point range and Growth
                      contribution for each option.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={4}
                      maxLength={4000}
                      disabled={mutation.isPending}
                      placeholder="Concise achievement context for verification."
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="evidenceAssetId"
              render={() => (
                <FormItem>
                  <FormLabel>Evidence file</FormLabel>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-start gap-2"
                    disabled={mutation.isPending}
                    onClick={() => setVaultOpen(true)}
                  >
                    <Paperclip className="h-4 w-4" />
                    {selectedEvidence?.label ||
                      selectedEvidence?.originalName ||
                      "Choose from Media Vault"}
                  </Button>
                  <FormDescription>
                    Required. Images up to 2 MB or PDF/DOCX/XLSX/PPTX up to 5
                    MB.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                className="gap-2"
                disabled={mutation.isPending}
              >
                <Award className="h-4 w-4" /> Review submission
              </Button>
            </div>
          </form>
        </Form>

        <Dialog open={Boolean(pendingValues)} onOpenChange={changeConfirmation}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>
                Submit this achievement for verification?
              </DialogTitle>
              <DialogDescription>
                Confirm the selected student and evidence-backed record. The
                backend will append it to the Class Teacher queue.
              </DialogDescription>
            </DialogHeader>
            {pendingValues ? (
              <div className="space-y-2 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-semibold">{pendingValues.title}</p>
                <p>
                  {(categoriesQuery.data ?? []).find(
                    (category) => category.id === pendingValues.categoryId,
                  )?.name || "Selected school category"}
                </p>
                <p>
                  {pendingClass
                    ? getTenantTeachingClassLabel(pendingClass)
                    : "Selected class"}
                </p>
                <p>One active enrolled student selected</p>
              </div>
            ) : null}
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Achievement was not submitted</AlertTitle>
                <AlertDescription>
                  {getTenantAchievementErrorMessage(mutation.error)} Confirm
                  again to retry with the same request key.
                </AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => changeConfirmation(false)}
              >
                Back to edit
              </Button>
              <Button
                type="button"
                className="gap-2"
                disabled={mutation.isPending}
                onClick={confirm}
              >
                {mutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {mutation.isPending ? "Submitting..." : "Confirm submission"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <TenantMediaVaultDialog
          open={vaultOpen}
          onOpenChange={setVaultOpen}
          allowedKinds={["IMAGE", "DOCUMENT"]}
          selectedAssetId={form.getValues("evidenceAssetId")}
          onSelect={(item) => {
            form.setValue("evidenceAssetId", item.id, {
              shouldDirty: true,
              shouldValidate: true,
            });
            setSelectedEvidence(item);
            setVaultOpen(false);
          }}
        />
      </CardContent>
    </Card>
  );
};

export default TenantAchievementSubmissionForm;
