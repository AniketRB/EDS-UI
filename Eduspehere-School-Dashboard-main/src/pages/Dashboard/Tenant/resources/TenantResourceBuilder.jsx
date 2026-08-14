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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { routes } from "@/utils/app.constants";
import { PERMISSIONS } from "@/utils/permissions.constants";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Loader2,
  Paperclip,
  Save,
  Send,
  UsersRound,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Navigate, useNavigate, useOutletContext } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import TenantMediaVaultDialog from "../media-vault/components/TenantMediaVaultDialog";
import { useTenantTeachingContext } from "../teacher/hooks/useTenantTeachingContext";
import {
  getTenantTeachingClassLabel,
  getTenantTeachingClassSubjects,
} from "../teacher/utils/tenantTeachingContext.utils";
import { hasTenantPermission } from "../utils/tenantContext.utils";
import TenantResourceBuilderStepper from "./components/TenantResourceBuilderStepper";
import TenantStudentSelector from "./components/TenantStudentSelector";
import { useCreateTenantResource } from "./hooks/useTenantResources";
import {
  tenantCreatableResourceTypes,
  tenantResourceFormSchema,
  tenantResponseActivityTypes,
} from "./schemas/tenantResources.schemas";
import {
  clearTenantResourceDraft,
  formatTenantResourceDraftSavedAt,
  getTenantResourceDraftKey,
  readTenantResourceDraft,
  writeTenantResourceDraft,
} from "./utils/tenantResourceDraft.utils";
import {
  buildTenantResourcePayload,
  getTenantResourceCreatedNotice,
  getTenantResourcesErrorMessage,
  tenantResourceFormDefaults,
  tenantResourceTargetLabels,
  tenantResourceTypeLabels,
} from "./utils/tenantResources.utils";

const STEPS = [
  {
    title: "Activity",
    description: "Choose the response format and create the student-facing content.",
    icon: FileText,
    fields: ["type", "title", "body", "pollOptionsText", "externalUrl"],
  },
  {
    title: "Audience",
    description: "Choose the mapped classes, subject, or individual students.",
    icon: UsersRound,
    fields: [
      "targetType",
      "classSectionId",
      "classSubjectId",
      "studentUserIds",
    ],
  },
  {
    title: "Materials & timing",
    description: "Add supporting material and set the response deadline.",
    icon: CalendarClock,
    fields: ["attachmentAssetId", "deadline"],
  },
  {
    title: "Review & publish",
    description: "Check the complete student experience before publishing.",
    icon: ClipboardCheck,
    fields: [],
  },
];

const cloneDefaults = () => ({
  ...tenantResourceFormDefaults,
  studentUserIds: [],
});
const browserStorage = () =>
  typeof window === "undefined" ? null : window.sessionStorage;

const firstStepWithError = (errors) => {
  if (
    errors.type ||
    errors.title ||
    errors.body ||
    errors.pollOptionsText ||
    errors.externalUrl
  ) {
    return 0;
  }
  if (
    errors.targetType ||
    errors.classSectionId ||
    errors.classSubjectId ||
    errors.studentUserIds
  ) {
    return 1;
  }
  if (errors.attachmentAssetId || errors.deadline) return 2;
  return 0;
};

const TenantResourceBuilderContent = ({ tenantContext }) => {
  const navigate = useNavigate();
  const teachingQuery = useTenantTeachingContext(true);
  const mutation = useCreateTenantResource();
  const draftKey = useMemo(
    () => getTenantResourceDraftKey(tenantContext),
    [tenantContext],
  );
  const restoredDraft = useMemo(
    () => readTenantResourceDraft(browserStorage(), draftKey),
    [draftKey],
  );
  const [currentStep, setCurrentStep] = useState(
    Math.min(Math.max(Number(restoredDraft?.step ?? 0), 0), STEPS.length - 1),
  );
  const [savedAt, setSavedAt] = useState(restoredDraft?.savedAt ?? null);
  const [saveNotice, setSaveNotice] = useState(
    restoredDraft ? "Recovered your unfinished activity." : null,
  );
  const [vaultOpen, setVaultOpen] = useState(false);
  const [selectedAttachment, setSelectedAttachment] = useState(null);
  const saveTimer = useRef(null);
  const form = useForm({
    resolver: zodResolver(tenantResourceFormSchema),
    defaultValues: {
      ...cloneDefaults(),
      ...(restoredDraft?.values ?? {}),
    },
    mode: "onTouched",
  });
  const values = useWatch({ control: form.control });
  const type = useWatch({ control: form.control, name: "type" });
  const targetType = useWatch({ control: form.control, name: "targetType" });
  const classSectionId = useWatch({
    control: form.control,
    name: "classSectionId",
  });
  const classes = Array.isArray(teachingQuery.data?.classes)
    ? teachingQuery.data.classes
    : [];
  const subjects = getTenantTeachingClassSubjects(classes, classSectionId);
  const selectedClass = classes.find((item) => item.id === classSectionId);
  const selectedSubject = subjects.find(
    (item) => item.id === form.getValues("classSubjectId"),
  );

  const persist = useCallback(
    (nextValues = form.getValues(), step = currentStep, notify = false) => {
      const draft = writeTenantResourceDraft(
        browserStorage(),
        draftKey,
        nextValues,
        step,
      );
      setSavedAt(draft?.savedAt ?? null);
      if (notify) setSaveNotice("Draft saved on this device.");
    },
    [currentStep, draftKey, form],
  );

  useEffect(() => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      persist(values, currentStep);
    }, 650);
    return () => window.clearTimeout(saveTimer.current);
  }, [currentStep, persist, values]);

  const changeStep = (step) => {
    persist(form.getValues(), step);
    setCurrentStep(step);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const next = async () => {
    const valid = await form.trigger(STEPS[currentStep].fields, {
      shouldFocus: true,
    });
    if (!valid) return;
    changeStep(Math.min(currentStep + 1, STEPS.length - 1));
  };

  const publish = async () => {
    mutation.reset();
    const valid = await form.trigger(undefined, { shouldFocus: true });
    if (!valid) {
      changeStep(firstStepWithError(form.formState.errors));
      setSaveNotice("Complete the highlighted fields before publishing.");
      return;
    }
    try {
      const resource = await mutation.mutateAsync(
        buildTenantResourcePayload(form.getValues()),
      );
      clearTenantResourceDraft(browserStorage(), draftKey);
      navigate(routes.TENANT.routes.resources.path, {
        replace: true,
        state: { notice: getTenantResourceCreatedNotice(resource) },
      });
    } catch {
      // Form and session draft stay intact for a safe retry.
    }
  };

  if (teachingQuery.isError) {
    return (
      <TenantErrorState
        error={teachingQuery.error}
        onRetry={teachingQuery.refetch}
        title="Teaching mappings could not be loaded"
      />
    );
  }

  return (
    <div className="mx-auto min-w-0 max-w-6xl space-y-5 pb-44 sm:pb-28">
      <header className="space-y-4">
        <Button
          type="button"
          variant="ghost"
          className="-ml-3 gap-2"
          onClick={() => {
            persist(form.getValues(), currentStep);
            navigate(routes.TENANT.routes.resources.path);
          }}
        >
          <ArrowLeft className="h-4 w-4" /> Back to activities
        </Button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">Activity builder</p>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {form.getValues("title") || "Create a learning activity"}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Work through each section at your pace. Your unfinished activity
              is recovered in this browser session until it is published.
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {formatTenantResourceDraftSavedAt(savedAt)}
          </div>
        </div>
        <Progress
          value={((currentStep + 1) / STEPS.length) * 100}
          className="h-1"
          aria-label={`${currentStep + 1} of ${STEPS.length} steps`}
        />
      </header>

      <TenantResourceBuilderStepper
        steps={STEPS}
        currentStep={currentStep}
        onStepChange={changeStep}
      />

      {saveNotice ? (
        <Alert className="bg-muted/30">
          <Save className="h-4 w-4" />
          <AlertTitle>Draft progress</AlertTitle>
          <AlertDescription>{saveNotice}</AlertDescription>
        </Alert>
      ) : null}

      {mutation.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Learning activity was not published</AlertTitle>
          <AlertDescription>
            {getTenantResourcesErrorMessage(mutation.error)} Your draft remains
            available for retry.
          </AlertDescription>
        </Alert>
      ) : null}

      <Form {...form}>
        <form noValidate onSubmit={(event) => event.preventDefault()}>
          <Card className="overflow-hidden">
            <CardHeader className="border-b bg-muted/20">
              <CardTitle>{STEPS[currentStep].title}</CardTitle>
              <CardDescription>{STEPS[currentStep].description}</CardDescription>
            </CardHeader>
            <CardContent className="p-5 sm:p-7 lg:p-8">
              {currentStep === 0 ? (
                <div className="space-y-6">
                  <FormField
                    control={form.control}
                    name="type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Activity type</FormLabel>
                        <Select
                          value={field.value}
                          disabled={mutation.isPending}
                          onValueChange={(value) => {
                            field.onChange(value);
                            if (!tenantResponseActivityTypes.includes(value)) {
                              form.setValue("deadline", "", {
                                shouldValidate: true,
                              });
                            }
                            if (value !== "POLL") {
                              form.setValue("pollOptionsText", "", {
                                shouldValidate: true,
                              });
                            }
                          }}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {tenantCreatableResourceTypes.map((value) => (
                              <SelectItem key={value} value={value}>
                                {tenantResourceTypeLabels[value]}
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
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Title</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            maxLength={180}
                            disabled={mutation.isPending}
                            placeholder="What should students recognise?"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {type === "POLL" ? (
                    <FormField
                      control={form.control}
                      name="pollOptionsText"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Poll options</FormLabel>
                          <FormControl>
                            <Textarea
                              {...field}
                              rows={6}
                              maxLength={1610}
                              placeholder={"Option A\nOption B\nOption C"}
                              disabled={mutation.isPending}
                            />
                          </FormControl>
                          <FormDescription>
                            Add 2–10 unique choices, one per line.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ) : null}
                  <FormField
                    control={form.control}
                    name="body"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Instructions or note</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            rows={8}
                            maxLength={10000}
                            disabled={mutation.isPending}
                            placeholder="Add the teaching content, instructions, or context."
                          />
                        </FormControl>
                        <FormDescription>
                          Polls may be published without additional instructions.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              ) : null}

              {currentStep === 1 ? (
                <div className="space-y-6">
                  <FormField
                    control={form.control}
                    name="targetType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Audience</FormLabel>
                        <Select
                          value={field.value}
                          disabled={mutation.isPending}
                          onValueChange={(value) => {
                            field.onChange(value);
                            form.setValue("studentUserIds", [], {
                              shouldValidate: true,
                            });
                            if (value === "ALL_MY_CLASSES") {
                              form.setValue("classSectionId", "", {
                                shouldValidate: true,
                              });
                              form.setValue("classSubjectId", "", {
                                shouldValidate: true,
                              });
                            }
                          }}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {Object.entries(tenantResourceTargetLabels).map(
                              ([value, label]) => (
                                <SelectItem key={value} value={value}>
                                  {label}
                                </SelectItem>
                              ),
                            )}
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          Audience membership is snapshotted when you publish.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {targetType !== "ALL_MY_CLASSES" ? (
                    <div className="grid gap-5 md:grid-cols-2">
                      <FormField
                        control={form.control}
                        name="classSectionId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Mapped class</FormLabel>
                            <Select
                              value={field.value}
                              disabled={mutation.isPending || teachingQuery.isLoading}
                              onValueChange={(value) => {
                                field.onChange(value);
                                form.setValue("classSubjectId", "", {
                                  shouldValidate: true,
                                });
                                form.setValue("studentUserIds", [], {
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
                        name="classSubjectId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Subject (optional)</FormLabel>
                            <Select
                              value={field.value || "NONE"}
                              disabled={mutation.isPending || !classSectionId}
                              onValueChange={(value) =>
                                field.onChange(value === "NONE" ? "" : value)
                              }
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="NONE">
                                  No specific subject
                                </SelectItem>
                                {subjects.map((item) => (
                                  <SelectItem key={item.id} value={item.id}>
                                    {item.subject.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  ) : null}
                  {targetType === "INDIVIDUAL_STUDENTS" ? (
                    <FormField
                      control={form.control}
                      name="studentUserIds"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Students</FormLabel>
                          <TenantStudentSelector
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
                  ) : null}
                </div>
              ) : null}

              {currentStep === 2 ? (
                <div className="grid gap-6 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="attachmentAssetId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Attachment (optional)</FormLabel>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            className="flex-1 justify-start gap-2"
                            disabled={mutation.isPending}
                            onClick={() => setVaultOpen(true)}
                          >
                            <Paperclip className="h-4 w-4" />
                            {selectedAttachment?.label ||
                              selectedAttachment?.originalName ||
                              (field.value
                                ? "Media Vault attachment selected"
                                : "Choose from Media Vault")}
                          </Button>
                          {field.value ? (
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label="Remove attachment"
                              onClick={() => {
                                field.onChange("");
                                setSelectedAttachment(null);
                              }}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          ) : null}
                        </div>
                        <FormDescription>
                          Images up to 2 MB or documents up to 5 MB.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {tenantResponseActivityTypes.includes(type) ? (
                    <FormField
                      control={form.control}
                      name="deadline"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Response deadline</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="datetime-local"
                              disabled={mutation.isPending}
                            />
                          </FormControl>
                          <FormDescription>
                            The deadline must be in the future.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ) : (
                    <div className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">
                      This activity does not collect a student response, so it
                      does not need a deadline.
                    </div>
                  )}
                </div>
              ) : null}

              {currentStep === 3 ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge>{tenantResourceTypeLabels[type]}</Badge>
                    <Badge variant="outline">
                      {tenantResourceTargetLabels[targetType]}
                    </Badge>
                    {selectedClass ? (
                      <Badge variant="secondary">
                        {getTenantTeachingClassLabel(selectedClass)}
                      </Badge>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Title
                    </p>
                    <h2 className="mt-1 text-xl font-semibold">
                      {form.getValues("title") || "Untitled activity"}
                    </h2>
                  </div>
                  {form.getValues("body") ? (
                    <div className="rounded-lg bg-muted/30 p-4">
                      <p className="whitespace-pre-wrap text-sm">
                        {form.getValues("body")}
                      </p>
                    </div>
                  ) : null}
                  {type === "POLL" ? (
                    <div>
                      <p className="mb-2 text-sm font-medium">Poll choices</p>
                      <ol className="space-y-2">
                        {form
                          .getValues("pollOptionsText")
                          .split("\n")
                          .map((option) => option.trim())
                          .filter(Boolean)
                          .map((option, index) => (
                            <li
                              key={`${option}-${index}`}
                              className="rounded-md border px-3 py-2 text-sm"
                            >
                              {index + 1}. {option}
                            </li>
                          ))}
                      </ol>
                    </div>
                  ) : null}
                  <div className="grid gap-4 rounded-lg border p-4 text-sm sm:grid-cols-2">
                    <div>
                      <p className="font-medium">Audience</p>
                      <p className="text-muted-foreground">
                        {tenantResourceTargetLabels[targetType]}
                        {selectedClass
                          ? ` · ${getTenantTeachingClassLabel(selectedClass)}`
                          : ""}
                        {selectedSubject?.subject?.name
                          ? ` · ${selectedSubject.subject.name}`
                          : ""}
                        {targetType === "INDIVIDUAL_STUDENTS"
                          ? ` · ${form.getValues("studentUserIds").length} selected`
                          : ""}
                      </p>
                    </div>
                    <div>
                      <p className="font-medium">Materials and timing</p>
                      <p className="text-muted-foreground">
                        {form.getValues("attachmentAssetId")
                          ? "Attachment included"
                          : "No attachment"}
                        {form.getValues("deadline")
                          ? ` · Due ${new Intl.DateTimeFormat(undefined, {
                              dateStyle: "medium",
                              timeStyle: "short",
                            }).format(new Date(form.getValues("deadline")))}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <Alert>
                    <ClipboardCheck className="h-4 w-4" />
                    <AlertTitle>Ready for your final check</AlertTitle>
                    <AlertDescription>
                      Publishing snapshots the audience immediately. You can
                      archive the activity later, but you cannot delete its
                      student history.
                    </AlertDescription>
                  </Alert>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </form>
      </Form>

      <TenantMediaVaultDialog
        open={vaultOpen}
        onOpenChange={setVaultOpen}
        allowedKinds={["IMAGE", "DOCUMENT"]}
        selectedAssetId={form.getValues("attachmentAssetId")}
        onSelect={(item) => {
          form.setValue("attachmentAssetId", item.id, {
            shouldDirty: true,
            shouldValidate: true,
          });
          setSelectedAttachment(item);
          setVaultOpen(false);
        }}
      />

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.06)] backdrop-blur md:left-[var(--sidebar-width)]">
        <div className="mx-auto flex max-w-6xl flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1 gap-2 sm:flex-none"
              disabled={mutation.isPending || currentStep === 0}
              onClick={() => changeStep(currentStep - 1)}
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="flex-1 gap-2 sm:flex-none"
              disabled={mutation.isPending}
              onClick={() => persist(form.getValues(), currentStep, true)}
            >
              <Save className="h-4 w-4" /> Save locally
            </Button>
          </div>
          {currentStep < STEPS.length - 1 ? (
            <Button
              type="button"
              className="gap-2"
              disabled={mutation.isPending}
              onClick={next}
            >
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              className="gap-2"
              disabled={mutation.isPending}
              onClick={publish}
            >
              {mutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {mutation.isPending ? "Publishing..." : "Publish activity"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

const TenantResourceBuilder = () => {
  const { tenantContext } = useOutletContext();
  if (
    tenantContext.user.kind !== "TEACHER" ||
    !hasTenantPermission(tenantContext, PERMISSIONS.MANAGE_TENANT_RESOURCES)
  ) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantResourceBuilderContent tenantContext={tenantContext} />;
};

export default TenantResourceBuilder;
