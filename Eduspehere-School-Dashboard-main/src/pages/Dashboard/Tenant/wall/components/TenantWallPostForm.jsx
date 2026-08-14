/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { StepProgress } from "@/components/layout/PageScaffold";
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
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  KeyRound,
  Loader2,
  Send,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import TenantMediaVaultDialog from "../../media-vault/components/TenantMediaVaultDialog";
import { useCreateTenantWallPost } from "../hooks/useTenantWall";
import { tenantWallPostSchema } from "../schemas/tenantWall.schemas";
import {
  buildTenantWallPostPayload,
  getTenantWallAvailableContentTypes,
  getTenantWallErrorMessage,
  getTenantWallPostDefaults,
  getTenantWallPostNotice,
  isTenantWallAdmin,
  isTenantWallSourceBacked,
  tenantWallContentTypeLabels,
} from "../utils/tenantWall.utils";
import TenantWallSourcePicker from "./TenantWallSourcePicker";
import TenantWallStudentPicker from "./TenantWallStudentPicker";

const TenantWallPostForm = ({
  tenantContext,
  mappedClasses,
  classTeacherClasses,
  onCompleted,
}) => {
  const admin = isTenantWallAdmin(tenantContext);
  const contentTypes = getTenantWallAvailableContentTypes(tenantContext, {
    classTeacherClasses,
  });
  const mutation = useCreateTenantWallPost();
  const [pendingValues, setPendingValues] = useState(null);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [step, setStep] = useState(1);
  const form = useForm({
    resolver: zodResolver(tenantWallPostSchema),
    defaultValues: {
      ...getTenantWallPostDefaults(contentTypes, admin),
      classSectionId: mappedClasses[0]?.id ?? "",
    },
  });
  const media = useFieldArray({ control: form.control, name: "media" });
  const contentType = useWatch({ control: form.control, name: "contentType" });
  const classSectionId = useWatch({
    control: form.control,
    name: "classSectionId",
  });
  const sourceBacked = isTenantWallSourceBacked(contentType);
  const steps = ["Post details", "Audience", "Images & review"];

  const continueFromDetails = async () => {
    const valid = await form.trigger([
      "contentType",
      "title",
      "body",
      "pinExpiry",
    ]);
    if (valid) setStep(2);
  };

  const continueFromAudience = async () => {
    const valid = await form.trigger(
      sourceBacked
        ? ["sourceId"]
        : ["classSectionId", "studentUserIds"],
    );
    if (valid) setStep(3);
  };

  const changeType = (nextType, onChange) => {
    onChange(nextType);
    form.setValue("sourceId", "", { shouldValidate: true });
    form.setValue("studentUserIds", [], { shouldValidate: true });
    if (!admin) {
      form.setValue("classSectionId", mappedClasses[0]?.id ?? "", {
        shouldValidate: false,
      });
    }
  };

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
        buildTenantWallPostPayload(pendingValues, tenantContext, {
          classTeacherClasses,
        }),
      );
      onCompleted(getTenantWallPostNotice(result));
      form.reset({
        ...getTenantWallPostDefaults(contentTypes, admin),
        classSectionId: mappedClasses[0]?.id ?? "",
      });
      setStep(1);
      setPendingValues(null);
    } catch {
      // Keep the exact post payload so an uncertain retry reuses its request key.
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {admin ? "Compose a School Wall post" : "Post to a Class Wall"}
        </CardTitle>
        <CardDescription>
          Use a canonical source where required, or select active students for a
          staff-authored post. Nothing is fabricated client-side.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert className="bg-muted/30">
          <KeyRound className="h-4 w-4" />
          <AlertTitle>Where this post will appear</AlertTitle>
          <AlertDescription>
            Your post appears on the selected Class Wall first. A Principal or
            School Admin can later share it on the School Wall when every
            featured student has active consent.
          </AlertDescription>
        </Alert>
        <StepProgress steps={steps} currentStep={step} />
        <Form {...form}>
          <form
            className="space-y-5"
            noValidate
            onSubmit={form.handleSubmit((values) => {
              mutation.reset();
              setPendingValues(values);
            })}
          >
            <input type="hidden" {...form.register("scope")} />
            {step === 1 ? (
              <div className="space-y-5">
                <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="contentType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Supported post type</FormLabel>
                    <Select
                      value={field.value}
                      disabled={mutation.isPending}
                      onValueChange={(value) =>
                        changeType(value, field.onChange)
                      }
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {contentTypes.map((type) => (
                          <SelectItem key={type} value={type}>
                            {tenantWallContentTypeLabels[type]}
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
                name="pinExpiry"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pin expiry (optional)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="datetime-local"
                        disabled={mutation.isPending}
                      />
                    </FormControl>
                    <FormDescription>
                      The backend automatically archives an expired publication.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
                </div>
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Caption (optional)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      maxLength={180}
                      disabled={mutation.isPending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="body"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Thought or description (optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={5}
                      maxLength={5000}
                      disabled={mutation.isPending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    onClick={continueFromDetails}
                    disabled={mutation.isPending}
                  >
                    Choose audience <ArrowRight aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : null}

            {step === 2 && sourceBacked ? (
              <FormField
                control={form.control}
                name="sourceId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Canonical source</FormLabel>
                    <TenantWallSourcePicker
                      contentType={contentType}
                      value={field.value}
                      onChange={(value) => {
                        field.onChange(value);
                        form.trigger("sourceId");
                      }}
                      mappedClasses={mappedClasses}
                      classTeacherClasses={classTeacherClasses}
                      disabled={mutation.isPending}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : step === 2 ? (
              <div className="space-y-4">
                {!admin ? (
                  <FormField
                    control={form.control}
                    name="classSectionId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Class Wall</FormLabel>
                        <Select
                          value={field.value}
                          disabled={mutation.isPending}
                          onValueChange={(value) => {
                            field.onChange(value);
                            form.setValue("studentUserIds", [], {
                              shouldValidate: true,
                            });
                          }}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a mapped class" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {mappedClasses.map((classSection) => (
                              <SelectItem
                                key={classSection.id}
                                value={classSection.id}
                              >
                                {getTenantTeachingClassLabel(classSection)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          The post becomes visible to this associated class.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ) : null}
                <FormField
                  control={form.control}
                  name="studentUserIds"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Featured students (optional)</FormLabel>
                      <TenantWallStudentPicker
                        admin={admin}
                        classSectionId={classSectionId}
                        selectedIds={field.value}
                        onChange={(value) => {
                          field.onChange(value);
                          form.trigger("studentUserIds");
                        }}
                        disabled={mutation.isPending}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            ) : null}
            {step === 2 ? (
              <div className="flex flex-wrap justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                >
                  <ArrowLeft aria-hidden="true" /> Back
                </Button>
                <Button type="button" onClick={continueFromAudience}>
                  Add images <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-5">
                <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">Images</p>
                  <p className="text-xs text-muted-foreground">
                    Choose up to four reusable images from your Media Vault.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="gap-2"
                  disabled={mutation.isPending || media.fields.length >= 4}
                  onClick={() => setVaultOpen(true)}
                >
                  <ImagePlus className="h-4 w-4" /> Choose image
                </Button>
              </div>
              {media.fields.map((item, index) => (
                <div
                  key={item.id}
                  className="grid gap-3 rounded-lg border p-3 md:grid-cols-[8rem_1fr_auto]"
                >
                  <img
                    src={form.getValues(`media.${index}.url`)}
                    alt=""
                    className="aspect-square w-full rounded-md bg-muted object-cover"
                  />
                  <FormField
                    control={form.control}
                    name={`media.${index}.alt`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Alternative text</FormLabel>
                        <FormControl>
                          <Input {...field} maxLength={300} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="self-end"
                    disabled={mutation.isPending}
                    onClick={() => media.remove(index)}
                    aria-label={`Remove image ${index + 1}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              {!media.fields.length ? (
                <div className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">
                  <ImagePlus className="mx-auto mb-2 h-6 w-6" /> No media added.
                </div>
              ) : null}
              {form.formState.errors.media?.root?.message ? (
                <p className="text-sm text-destructive">
                  {form.formState.errors.media.root.message}
                </p>
              ) : null}
                </div>

                <div className="flex flex-wrap justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(2)}
                  >
                    <ArrowLeft aria-hidden="true" /> Back
                  </Button>
                  <Button
                    type="submit"
                    className="gap-2"
                    disabled={mutation.isPending}
                  >
                    <Send className="h-4 w-4" />{" "}
                    {admin ? "Review post" : "Review Class Wall post"}
                  </Button>
                </div>
              </div>
            ) : null}
          </form>
        </Form>

        <Dialog open={Boolean(pendingValues)} onOpenChange={changeConfirmation}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {pendingValues?.scope === "CLASS"
                  ? "Publish this Class Wall post?"
                  : "Submit this School Wall post?"}
              </DialogTitle>
              <DialogDescription>
                Confirm the supported type, featured students or source, and
                media.
              </DialogDescription>
            </DialogHeader>
            {pendingValues ? (
              <div className="space-y-2 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-semibold">
                  {pendingValues.title || "Untitled post"}
                </p>
                <p>{tenantWallContentTypeLabels[pendingValues.contentType]}</p>
                <p>
                  {sourceBacked
                    ? "One canonical source selected"
                    : `${pendingValues.studentUserIds.length} featured students selected`}
                </p>
                <p>{pendingValues.media.length} media items</p>
              </div>
            ) : null}
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Wall post was not submitted</AlertTitle>
                <AlertDescription>
                  {getTenantWallErrorMessage(mutation.error)} Confirm again to
                  retry with the same request key.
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
          selectedAssetId={null}
          onSelect={(item) => {
            if (
              media.fields.some(
                (_, index) =>
                  form.getValues(`media.${index}.assetId`) === item.id,
              )
            ) {
              form.setError("media", {
                message: "That image is already attached.",
              });
              return;
            }
            media.append({
              assetId: item.id,
              url: item.url,
              alt: item.label || "Class Wall image",
            });
            form.clearErrors("media");
            setVaultOpen(false);
          }}
        />
      </CardContent>
    </Card>
  );
};

export default TenantWallPostForm;
