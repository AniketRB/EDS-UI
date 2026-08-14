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
  Image,
  Images,
  KeyRound,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import { useCreateTenantSparkPrompt } from "../hooks/useTenantSpark";
import { tenantSparkPromptSchema } from "../schemas/tenantSpark.schemas";
import {
  buildTenantSparkPromptPayload,
  getTenantSparkErrorMessage,
  getTenantSparkPromptDefaults,
  getTenantSparkPromptNotice,
} from "../utils/tenantSpark.utils";
import TenantMediaVaultDialog from "../../media-vault/components/TenantMediaVaultDialog";

const newOption = () => ({
  id: `option_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`,
  text: "",
  imageAssetId: "",
});

const defaultsFor = (teacher, classes) => ({
  ...getTenantSparkPromptDefaults(),
  audienceScope: teacher ? "CLASSES" : "GLOBAL",
  classSectionIds: teacher && classes[0] ? [classes[0].id] : [],
});

const TenantSparkPromptForm = ({
  teacher,
  classes,
  onCompleted,
  perClassEnabled,
}) => {
  const mutation = useCreateTenantSparkPrompt();
  const [pendingValues, setPendingValues] = useState(null);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [vaultTarget, setVaultTarget] = useState({ kind: "prompt" });
  const [selectedMedia, setSelectedMedia] = useState({});
  const form = useForm({
    resolver: zodResolver(tenantSparkPromptSchema),
    defaultValues: defaultsFor(teacher, classes),
  });
  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: "options",
  });
  const type = useWatch({ control: form.control, name: "type" });
  const audienceScope = useWatch({
    control: form.control,
    name: "audienceScope",
  });
  const selectedClassIds =
    useWatch({ control: form.control, name: "classSectionIds" }) ?? [];

  const changeType = (nextType) => {
    form.setValue("type", nextType, { shouldValidate: true });
    if (nextType === "TEXT") {
      form.setValue("imageAssetId", "");
      replace([]);
    } else if (nextType === "MCQ" && fields.length < 2) {
      replace([newOption(), newOption()]);
    }
  };

  const openVault = (target = { kind: "prompt" }) => {
    setVaultTarget(target);
    setVaultOpen(true);
  };

  const selectMedia = (item) => {
    setSelectedMedia((current) => ({ ...current, [item.id]: item }));
    if (vaultTarget.kind === "option") {
      form.setValue(`options.${vaultTarget.index}.imageAssetId`, item.id, {
        shouldDirty: true,
        shouldValidate: true,
      });
    } else {
      if (type === "TEXT") changeType("IMAGE");
      form.setValue("imageAssetId", item.id, {
        shouldDirty: true,
        shouldValidate: true,
      });
    }
    setVaultOpen(false);
  };

  const toggleClass = (classId, checked) => {
    const next = checked
      ? [...new Set([...selectedClassIds, classId])]
      : selectedClassIds.filter((id) => id !== classId);
    form.setValue("classSectionIds", next, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const review = (values) => {
    mutation.reset();
    setPendingValues(values);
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
        buildTenantSparkPromptPayload(pendingValues, { teacher }),
      );
      onCompleted(getTenantSparkPromptNotice(result));
      form.reset(defaultsFor(teacher, classes));
      setSelectedMedia({});
      setPendingValues(null);
    } catch {
      // Keep the exact normalized prompt so a retry reuses its request key.
    }
  };

  const audienceLabel =
    pendingValues?.audienceScope === "GLOBAL"
      ? "Entire school"
      : classes
          .filter((item) => pendingValues?.classSectionIds?.includes(item.id))
          .map(getTenantTeachingClassLabel)
          .join(", ");

  return (
    <Card>
      <CardHeader>
        <CardTitle>Schedule a Spark</CardTitle>
        <CardDescription>
          {teacher
            ? "Send to one or more classes currently associated with you."
            : "Send globally or to any selected class or list of classes."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert className="bg-muted/30">
          <KeyRound className="h-4 w-4" />
          <AlertTitle>Duplicate prompts are prevented</AlertTitle>
          <AlertDescription>
            If your connection drops, you can submit the same prompt again
            without creating a duplicate.
          </AlertDescription>
        </Alert>
        <Form {...form}>
          <form
            className="space-y-5"
            noValidate
            onSubmit={form.handleSubmit(review)}
          >
            <div className="grid gap-4 md:grid-cols-3">
              <FormField
                control={form.control}
                name="audienceScope"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Audience</FormLabel>
                    <Select
                      value={field.value}
                      disabled={teacher || mutation.isPending}
                      onValueChange={(value) => {
                        field.onChange(value);
                        if (value === "GLOBAL") {
                          form.setValue("classSectionIds", []);
                        }
                      }}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {!teacher ? (
                          <SelectItem value="GLOBAL">Entire school</SelectItem>
                        ) : null}
                        {perClassEnabled ? (
                          <SelectItem value="CLASSES">
                            Specific classes
                          </SelectItem>
                        ) : null}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Spark format</FormLabel>
                    <Select
                      value={field.value}
                      disabled={mutation.isPending}
                      onValueChange={changeType}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="TEXT">Plain text</SelectItem>
                        <SelectItem value="MCQ">MCQ</SelectItem>
                        <SelectItem value="IMAGE">Image prompt</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="promptDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prompt date</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="date"
                        disabled={mutation.isPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {audienceScope === "CLASSES" ? (
              <FormField
                control={form.control}
                name="classSectionIds"
                render={() => (
                  <FormItem>
                    <FormLabel>Classes</FormLabel>
                    <div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-3">
                      {classes.map((classSection) => (
                        <label
                          key={classSection.id}
                          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted/50"
                        >
                          <Checkbox
                            checked={selectedClassIds.includes(classSection.id)}
                            disabled={mutation.isPending}
                            onCheckedChange={(checked) =>
                              toggleClass(classSection.id, checked === true)
                            }
                          />
                          {getTenantTeachingClassLabel(classSection)}
                        </label>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}

            <FormField
              control={form.control}
              name="promptText"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Prompt text</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={4}
                      maxLength={1000}
                      disabled={mutation.isPending}
                      placeholder="Write the Spark question or reflection..."
                    />
                  </FormControl>
                  <FormDescription>10–1,000 characters.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {type === "IMAGE" ? (
              <FormField
                control={form.control}
                name="imageAssetId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Prompt image</FormLabel>
                    {field.value && selectedMedia[field.value] ? (
                      <div className="flex items-center gap-3 rounded-xl border p-3">
                        <img
                          src={selectedMedia[field.value].url}
                          alt={selectedMedia[field.value].label || ""}
                          className="h-20 w-24 rounded-lg object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {selectedMedia[field.value].label || "Spark image"}
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="mt-2"
                            onClick={() => openVault({ kind: "prompt" })}
                          >
                            Choose another
                          </Button>
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label="Remove prompt image"
                          onClick={() => field.onChange("")}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        className="h-24 w-full border-dashed"
                        disabled={mutation.isPending}
                        onClick={() => openVault({ kind: "prompt" })}
                      >
                        <Images className="mr-2 h-5 w-5" />
                        Choose or upload an image
                      </Button>
                    )}
                    <FormDescription>
                      Select a reusable image from your personal Media Vault.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}

            {type === "MCQ" || fields.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Answer options</p>
                    <p className="text-xs text-muted-foreground">
                      Each option can contain text, an image, or both.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={fields.length >= 8 || mutation.isPending}
                    onClick={() => append(newOption())}
                  >
                    <Plus className="mr-1 h-4 w-4" /> Add option
                  </Button>
                </div>
                {fields.map((option, index) => (
                  <div
                    key={option.id}
                    className="grid gap-3 rounded-lg border p-3 md:grid-cols-[1fr_1fr_auto]"
                  >
                    <FormField
                      control={form.control}
                      name={`options.${index}.text`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Option {index + 1} text</FormLabel>
                          <FormControl>
                            <Input {...field} disabled={mutation.isPending} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`options.${index}.imageAssetId`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Option image</FormLabel>
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full justify-start overflow-hidden"
                            disabled={mutation.isPending}
                            onClick={() => openVault({ kind: "option", index })}
                          >
                            {field.value && selectedMedia[field.value] ? (
                              <>
                                <img
                                  src={selectedMedia[field.value].url}
                                  alt=""
                                  className="mr-2 h-6 w-8 rounded object-cover"
                                />
                                <span className="truncate">
                                  {selectedMedia[field.value].label ||
                                    "Selected image"}
                                </span>
                              </>
                            ) : (
                              <>
                                <Images className="mr-2 h-4 w-4" />
                                Choose image
                              </>
                            )}
                          </Button>
                          {field.value ? (
                            <button
                              type="button"
                              className="text-xs text-muted-foreground underline"
                              onClick={() => field.onChange("")}
                            >
                              Remove image
                            </button>
                          ) : null}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="self-end"
                      disabled={
                        (type === "MCQ" && fields.length <= 2) ||
                        mutation.isPending
                      }
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : type === "IMAGE" ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => replace([newOption(), newOption()])}
              >
                <Image className="mr-2 h-4 w-4" /> Add answer options
              </Button>
            ) : null}

            <div className="flex justify-end">
              <Button
                type="submit"
                className="gap-2"
                disabled={mutation.isPending}
              >
                <Sparkles className="h-4 w-4" /> Review prompt
              </Button>
            </div>
          </form>
        </Form>

        <Dialog open={Boolean(pendingValues)} onOpenChange={changeConfirmation}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Schedule this Spark?</DialogTitle>
              <DialogDescription>
                Confirm the format, audience, date, and exact content.
              </DialogDescription>
            </DialogHeader>
            {pendingValues ? (
              <div className="space-y-2 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-semibold">{pendingValues.promptText}</p>
                <p>
                  {pendingValues.type} · {pendingValues.promptDate}
                </p>
                <p>{audienceLabel || "No classes selected"}</p>
                {pendingValues.options.length ? (
                  <p>{pendingValues.options.length} answer options</p>
                ) : null}
              </div>
            ) : null}
            {mutation.isError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Prompt was not scheduled</AlertTitle>
                <AlertDescription>
                  {getTenantSparkErrorMessage(mutation.error)}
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
                {mutation.isPending ? "Scheduling..." : "Confirm schedule"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Button
          type="button"
          className="fixed bottom-6 right-6 z-30 size-14 rounded-full p-0 shadow-xl"
          aria-label="Open your Media Vault"
          onClick={() => openVault({ kind: "prompt" })}
        >
          <Images className="h-5 w-5" />
        </Button>
        <TenantMediaVaultDialog
          open={vaultOpen}
          onOpenChange={setVaultOpen}
          onSelect={selectMedia}
          selectedAssetId={
            vaultTarget.kind === "option"
              ? form.getValues(`options.${vaultTarget.index ?? 0}.imageAssetId`)
              : form.getValues("imageAssetId")
          }
        />
      </CardContent>
    </Card>
  );
};

export default TenantSparkPromptForm;
