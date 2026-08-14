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
import { Form } from "@/components/ui/form";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/utils/app.constants";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  ListChecks,
  Loader2,
  Save,
  Send,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  Navigate,
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import { useTenantTeachingContext } from "../teacher/hooks/useTenantTeachingContext";
import TenantQuizBuilderStepper from "./components/TenantQuizBuilderStepper";
import TenantQuizDetailsStep from "./components/TenantQuizDetailsStep";
import TenantQuizQuestionsStep from "./components/TenantQuizQuestionsStep";
import TenantQuizReviewStep from "./components/TenantQuizReviewStep";
import TenantQuizSettingsStep from "./components/TenantQuizSettingsStep";
import {
  useCreateTenantQuiz,
  useTenantQuizAnalytics,
  useTenantQuizAction,
  useUpdateTenantQuiz,
} from "./hooks/useTenantQuizzes";
import { tenantQuizFormSchema } from "./schemas/tenantQuizzes.schemas";
import {
  buildTenantQuizEditValues,
  buildTenantQuizPayload,
  buildTenantQuizUpdatePayload,
  canAccessTenantQuizzes,
  getTenantQuizErrorMessage,
  tenantQuizFormDefaults,
} from "./utils/tenantQuizzes.utils";
import {
  clearTenantQuizDraft,
  formatDraftSavedAt,
  getTenantQuizDraftKey,
  readTenantQuizDraft,
  writeTenantQuizDraft,
} from "./utils/tenantQuizDraft.utils";

const STEPS = [
  {
    title: "Quiz details",
    description: "Set the context students will see.",
    icon: FileText,
    fields: [
      "classSectionId",
      "classSubjectId",
      "title",
      "description",
      "instructions",
    ],
  },
  {
    title: "Schedule & settings",
    description: "Choose availability, deadlines, and answer visibility.",
    icon: CalendarClock,
    fields: [
      "availabilityMode",
      "availableFrom",
      "deadline",
      "answerKeyUnlockAt",
    ],
  },
  {
    title: "Build questions",
    description: "Create, score, and arrange the assessment.",
    icon: ListChecks,
    fields: ["questions"],
  },
  {
    title: "Review & publish",
    description: "Check the student experience before publishing.",
    icon: ClipboardCheck,
    fields: [],
  },
];

const cloneDefaults = () => JSON.parse(JSON.stringify(tenantQuizFormDefaults));
const browserStorage = () =>
  typeof window === "undefined" ? null : window.sessionStorage;

const firstStepWithError = (errors) => {
  if (
    errors.classSectionId ||
    errors.classSubjectId ||
    errors.title ||
    errors.description ||
    errors.instructions
  ) {
    return 0;
  }
  if (
    errors.availabilityMode ||
    errors.availableFrom ||
    errors.deadline ||
    errors.answerKeyUnlockAt
  )
    return 1;
  if (errors.questions) return 2;
  return 0;
};

const TenantQuizBuilderContent = ({ tenantContext }) => {
  const navigate = useNavigate();
  const { quizId } = useParams();
  const editing = Boolean(quizId);
  const teachingQuery = useTenantTeachingContext(true);
  const editQuery = useTenantQuizAnalytics(quizId, editing);
  const createMutation = useCreateTenantQuiz();
  const updateMutation = useUpdateTenantQuiz();
  const actionMutation = useTenantQuizAction();
  const draftKey = useMemo(
    () => getTenantQuizDraftKey(tenantContext, quizId),
    [quizId, tenantContext],
  );
  const restoredDraft = useMemo(
    () => readTenantQuizDraft(browserStorage(), draftKey),
    [draftKey],
  );
  const [currentStep, setCurrentStep] = useState(
    Math.min(Math.max(Number(restoredDraft?.step ?? 0), 0), STEPS.length - 1),
  );
  const [savedAt, setSavedAt] = useState(restoredDraft?.savedAt ?? null);
  const [saveNotice, setSaveNotice] = useState(
    restoredDraft ? "Recovered your unfinished quiz." : null,
  );
  const [serverDraftId, setServerDraftId] = useState(null);
  const saveTimer = useRef(null);
  const editInitialized = useRef(false);
  const form = useForm({
    resolver: zodResolver(tenantQuizFormSchema),
    defaultValues: {
      ...cloneDefaults(),
      ...(restoredDraft?.values ?? {}),
    },
    mode: "onTouched",
  });
  const values = useWatch({ control: form.control });
  const classes = Array.isArray(teachingQuery.data?.classes)
    ? teachingQuery.data.classes
    : [];
  const sourceQuiz = editQuery.data?.quiz;
  const editMode = sourceQuiz?.editPolicy?.mode;
  const assessmentLocked = editing && editMode !== "FULL";
  const busy =
    createMutation.isPending ||
    updateMutation.isPending ||
    actionMutation.isPending;

  useEffect(() => {
    if (!editing || !editQuery.data || editInitialized.current) return;
    const serverValues = buildTenantQuizEditValues(editQuery.data);
    const localIsNewer =
      restoredDraft?.values &&
      new Date(restoredDraft.savedAt).getTime() >
        new Date(editQuery.data.quiz.updatedAt).getTime();
    form.reset({
      ...cloneDefaults(),
      ...(localIsNewer ? restoredDraft.values : serverValues),
    });
    setSaveNotice(
      localIsNewer
        ? "Recovered your unfinished changes."
        : editMode === "FULL"
          ? "You can edit the complete quiz because students cannot access it yet."
          : "This quiz has opened. Assessment content is locked, but safe configuration changes remain available.",
    );
    editInitialized.current = true;
  }, [editMode, editQuery.data, editing, form, restoredDraft]);

  const persist = useCallback(
    (nextValues = form.getValues(), step = currentStep, notify = false) => {
      const draft = writeTenantQuizDraft(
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
    if (editing && !editInitialized.current) return undefined;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      persist(values, currentStep);
    }, 650);
    return () => window.clearTimeout(saveTimer.current);
  }, [currentStep, editing, persist, values]);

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

  const prepareServerDraft = async () => {
    const valid = await form.trigger(undefined, { shouldFocus: true });
    if (!valid) {
      changeStep(firstStepWithError(form.formState.errors));
      setSaveNotice(
        "Complete the highlighted fields before creating a server draft.",
      );
      return null;
    }
    if (serverDraftId) return serverDraftId;
    const quiz = await createMutation.mutateAsync(
      buildTenantQuizPayload(form.getValues()),
    );
    setServerDraftId(quiz.id);
    return quiz.id;
  };

  const saveServerDraft = async () => {
    createMutation.reset();
    actionMutation.reset();
    try {
      const quizId = await prepareServerDraft();
      if (!quizId) return;
      clearTenantQuizDraft(browserStorage(), draftKey);
      navigate(routes.TENANT.routes.quizzes.path, {
        replace: true,
        state: {
          notice: {
            title: "Quiz draft created",
            message:
              "The quiz is saved privately. Publish it from the quiz list when you are ready.",
          },
        },
      });
    } catch {
      // Form and session draft stay intact for a safe retry.
    }
  };

  const saveChanges = async () => {
    updateMutation.reset();
    try {
      const valid = await form.trigger(undefined, { shouldFocus: true });
      if (!valid) {
        changeStep(firstStepWithError(form.formState.errors));
        setSaveNotice("Complete the highlighted fields before saving.");
        return;
      }
      await updateMutation.mutateAsync({
        quizId,
        payload: buildTenantQuizUpdatePayload(form.getValues(), sourceQuiz),
      });
      clearTenantQuizDraft(browserStorage(), draftKey);
      navigate(routes.TENANT.routes.quizDetail.getPath(quizId), {
        replace: true,
        state: {
          notice: {
            title: "Quiz updated",
            message:
              editMode === "FULL"
                ? "The quiz content and configuration were saved."
                : "The allowed active-quiz configuration changes were saved.",
          },
        },
      });
    } catch {
      // Browser recovery remains available; stale-version errors require refresh.
    }
  };

  const publish = async () => {
    createMutation.reset();
    actionMutation.reset();
    try {
      const quizId = await prepareServerDraft();
      if (!quizId) return;
      await actionMutation.mutateAsync({ quizId, action: "PUBLISH" });
      clearTenantQuizDraft(browserStorage(), draftKey);
      navigate(routes.TENANT.routes.quizzes.path, {
        replace: true,
        state: {
          notice: {
            title:
              form.getValues("availabilityMode") === "SCHEDULED"
                ? "Quiz scheduled"
                : "Quiz published",
            message:
              form.getValues("availabilityMode") === "SCHEDULED"
                ? `The quiz will become available ${new Intl.DateTimeFormat(
                    undefined,
                    {
                      dateStyle: "medium",
                      timeStyle: "short",
                    },
                  ).format(new Date(form.getValues("availableFrom")))}.`
                : "The quiz is now available to students in its mapped class.",
          },
        },
      });
    } catch {
      // A successfully created server draft is reused if publishing is retried.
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
  if (editing && editQuery.isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="h-28 animate-pulse rounded-2xl bg-muted" />
        <div className="h-16 animate-pulse rounded-2xl bg-muted" />
        <div className="h-96 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }
  if (editing && editQuery.isError) {
    return (
      <TenantErrorState
        error={editQuery.error}
        onRetry={editQuery.refetch}
        title="Quiz editor could not be loaded"
      />
    );
  }
  if (editing && editMode === "READ_ONLY") {
    return (
      <Navigate to={routes.TENANT.routes.quizDetail.getPath(quizId)} replace />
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
            navigate(
              editing
                ? routes.TENANT.routes.quizDetail.getPath(quizId)
                : routes.TENANT.routes.quizzes.path,
            );
          }}
        >
          <ArrowLeft className="h-4 w-4" />{" "}
          {editing ? "Back to quiz" : "Back to quizzes"}
        </Button>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">
              {editing ? "Quiz editor" : "Quiz builder"}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {form.getValues("title") ||
                (editing ? "Edit quiz" : "Create a new quiz")}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {assessmentLocked
                ? "Students can already access this quiz, so questions, scoring, audience, and availability are protected."
                : "Work through each section at your pace. Your unfinished changes are recovered in this browser session."}
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {formatDraftSavedAt(savedAt)}
          </div>
        </div>
        <Progress
          value={((currentStep + 1) / STEPS.length) * 100}
          className="h-1"
          aria-label={`${currentStep + 1} of ${STEPS.length} steps`}
        />
      </header>

      <TenantQuizBuilderStepper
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

      {createMutation.isError ||
      updateMutation.isError ||
      actionMutation.isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>
            {updateMutation.isError
              ? "The quiz changes could not be saved"
              : actionMutation.isError
                ? "The draft was saved, but publishing failed"
                : "The quiz draft could not be created"}
          </AlertTitle>
          <AlertDescription>
            {getTenantQuizErrorMessage(
              updateMutation.error ??
                actionMutation.error ??
                createMutation.error,
            )}
          </AlertDescription>
        </Alert>
      ) : null}

      <Form {...form}>
        <form noValidate onSubmit={(event) => event.preventDefault()}>
          <Card className="overflow-hidden">
            <CardHeader className="border-b bg-muted/20">
              <CardTitle>{STEPS[currentStep].title}</CardTitle>
              <CardDescription>
                {STEPS[currentStep].description}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 sm:p-7 lg:p-8">
              {currentStep === 0 ? (
                <TenantQuizDetailsStep
                  classes={classes}
                  disabled={busy || teachingQuery.isLoading || assessmentLocked}
                />
              ) : null}
              {currentStep === 1 ? (
                <TenantQuizSettingsStep
                  editMode={editMode}
                  originalQuiz={sourceQuiz}
                  disabled={busy}
                />
              ) : null}
              {currentStep === 2 ? (
                <TenantQuizQuestionsStep disabled={busy || assessmentLocked} />
              ) : null}
              {currentStep === 3 ? (
                <TenantQuizReviewStep
                  classes={classes}
                  editMode={editMode}
                  onEdit={changeStep}
                />
              ) : null}
            </CardContent>
          </Card>
        </form>
      </Form>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.06)] backdrop-blur md:left-[var(--sidebar-width)]">
        <div className="mx-auto flex max-w-6xl flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1 gap-2 sm:flex-none"
              disabled={busy || currentStep === 0}
              onClick={() => changeStep(currentStep - 1)}
            >
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="flex-1 gap-2 sm:flex-none"
              disabled={busy}
              onClick={() => persist(form.getValues(), currentStep, true)}
            >
              <Save className="h-4 w-4" /> Save locally
            </Button>
          </div>
          {currentStep < STEPS.length - 1 ? (
            <Button
              type="button"
              className="gap-2"
              disabled={busy}
              onClick={next}
            >
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          ) : editing ? (
            <Button
              type="button"
              className="gap-2"
              disabled={busy}
              onClick={saveChanges}
            >
              {updateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save changes
            </Button>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="gap-2"
                disabled={busy}
                onClick={saveServerDraft}
              >
                {createMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Create server draft
              </Button>
              <Button
                type="button"
                className="gap-2"
                disabled={busy}
                onClick={publish}
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {form.getValues("availabilityMode") === "SCHEDULED"
                  ? "Schedule quiz"
                  : "Publish quiz"}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const TenantQuizBuilder = () => {
  const { tenantContext } = useOutletContext();
  if (!canAccessTenantQuizzes(tenantContext)) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }
  return <TenantQuizBuilderContent tenantContext={tenantContext} />;
};

export default TenantQuizBuilder;
