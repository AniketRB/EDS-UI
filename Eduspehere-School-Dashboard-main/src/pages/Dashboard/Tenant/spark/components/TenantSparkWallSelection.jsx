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
import {
  AlertCircle,
  EyeOff,
  LockKeyhole,
  Loader2,
  Save,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import TenantErrorState from "../../components/TenantErrorState";
import ActorIdentityLink from "../../components/ActorIdentityLink";
import { getTenantTeachingClassLabel } from "../../teacher/utils/tenantTeachingContext.utils";
import {
  useLockTenantSparkWallSelection,
  useSaveTenantSparkWallSelection,
  useTenantSparkWallSelection,
} from "../hooks/useTenantSpark";
import {
  tenantSparkWallQuerySchema,
  tenantSparkWallSelectionSchema,
} from "../schemas/tenantSpark.schemas";
import {
  buildTenantSparkWallSelectionPayload,
  formatTenantSparkDateTime,
  getTenantSparkErrorMessage,
  getTenantSparkSelectionNotice,
  getTenantSparkWallDefaults,
} from "../utils/tenantSpark.utils";

const sameTokens = (left, right) =>
  [...left].sort().join(":") === [...right].sort().join(":");

const TenantSparkWallSelection = ({ classes, onNotice }) => {
  const saveMutation = useSaveTenantSparkWallSelection();
  const lockMutation = useLockTenantSparkWallSelection();
  const [confirmation, setConfirmation] = useState(null);
  const form = useForm({
    resolver: zodResolver(tenantSparkWallSelectionSchema),
    defaultValues: getTenantSparkWallDefaults(classes),
  });
  const classSectionId = useWatch({
    control: form.control,
    name: "classSectionId",
  });
  const weekStart = useWatch({ control: form.control, name: "weekStart" });
  const selectedTokens = useWatch({
    control: form.control,
    name: "selectionTokens",
  });
  const queryFilters = useMemo(
    () => ({ classSectionId, weekStart }),
    [classSectionId, weekStart],
  );
  const validQuery = tenantSparkWallQuerySchema.safeParse(queryFilters).success;
  const query = useTenantSparkWallSelection(queryFilters, validQuery);
  const selection = query.data?.selection ?? null;
  const candidates = Array.isArray(query.data?.candidates)
    ? query.data.candidates
    : [];
  const savedTokens = useMemo(
    () => selection?.selectionTokens ?? [],
    [selection?.selectionTokens],
  );
  const selectionMatches = sameTokens(selectedTokens ?? [], savedTokens);
  const locked = selection?.namesRevealed === true;
  const loading = query.isLoading || query.isPlaceholderData;
  const resetSaveMutation = saveMutation.reset;
  const resetLockMutation = lockMutation.reset;

  useEffect(() => {
    form.setValue("selectionTokens", [], { shouldValidate: false });
    resetSaveMutation();
    resetLockMutation();
  }, [classSectionId, form, resetLockMutation, resetSaveMutation, weekStart]);

  useEffect(() => {
    if (query.isPlaceholderData || locked) return;
    form.setValue("selectionTokens", savedTokens, { shouldValidate: false });
  }, [form, locked, query.isPlaceholderData, savedTokens]);

  const toggleCandidate = (token, checked) => {
    const current = form.getValues("selectionTokens");
    const next = checked
      ? [...new Set([...current, token])].slice(0, 3)
      : current.filter((value) => value !== token);
    form.setValue("selectionTokens", next, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const changeConfirmation = (open) => {
    if (saveMutation.isPending || lockMutation.isPending) return;
    if (!open) {
      setConfirmation(null);
      saveMutation.reset();
      lockMutation.reset();
    }
  };

  const confirm = async () => {
    try {
      if (confirmation === "SAVE") {
        await saveMutation.mutateAsync(
          buildTenantSparkWallSelectionPayload(form.getValues()),
        );
        onNotice({
          title: "Anonymous weekly selection saved",
          message:
            "Names remain hidden. Review the chosen response text, then lock the set when ready.",
        });
      } else {
        const result = await lockMutation.mutateAsync(selection.id);
        onNotice(getTenantSparkSelectionNotice(result));
      }
      setConfirmation(null);
    } catch {
      // Preserve the exact anonymous token set or lock target for retry.
    }
  };

  const activeError =
    confirmation === "LOCK" ? lockMutation.error : saveMutation.error;
  const mutationPending = saveMutation.isPending || lockMutation.isPending;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Blind weekly selection</CardTitle>
        <CardDescription>
          Current Class Teachers choose one to three approved responses without
          student identity. Names appear only after the selection is locked.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert className="bg-muted/30">
          <EyeOff className="h-4 w-4" />
          <AlertTitle>Student names stay hidden while you choose</AlertTitle>
          <AlertDescription>
            Choose from the response text and basic details without seeing who
            wrote it. Student names appear only after you lock the selection.
            Consent is checked separately before anything reaches the School
            Wall.
          </AlertDescription>
        </Alert>
        <Form {...form}>
          <form
            className="space-y-4"
            noValidate
            onSubmit={form.handleSubmit(() => setConfirmation("SAVE"))}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="classSectionId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Current Class Teacher class</FormLabel>
                    <Select
                      value={field.value}
                      disabled={mutationPending}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a class" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {classes.map((classSection) => (
                          <SelectItem
                            key={classSection.id}
                            value={classSection.id}
                          >
                            {getTenantTeachingClassLabel(classSection)}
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
                name="weekStart"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Week starting Monday</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="date"
                        disabled={mutationPending}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {!validQuery ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Choose a valid class and Monday</AlertTitle>
                <AlertDescription>
                  Weekly candidates stay unavailable until both values are
                  valid.
                </AlertDescription>
              </Alert>
            ) : null}
            {loading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((item) => (
                  <div
                    key={item}
                    className="h-44 animate-pulse rounded-lg bg-muted"
                  />
                ))}
              </div>
            ) : null}
            {query.isError ? (
              <TenantErrorState
                error={query.error}
                onRetry={query.refetch}
                title="Blind weekly candidates could not be loaded"
              />
            ) : null}

            {!loading && !query.isError && locked ? (
              <div className="space-y-3">
                <Alert>
                  <LockKeyhole className="h-4 w-4" />
                  <AlertTitle>Weekly selection is locked</AlertTitle>
                  <AlertDescription>
                    Identity is now revealed only for the selected responses. No
                    further selection controls are available for this
                    class-week.
                  </AlertDescription>
                </Alert>
                {selection.responses.map((response, index) => (
                  <article
                    key={`${response.submittedAt}-${index}`}
                    className="space-y-3 rounded-lg border p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">
                        <ActorIdentityLink
                          actor={response.student}
                          tenantScoped
                          relationshipScoped
                        />
                      </p>
                      <div className="flex gap-2">
                        <Badge variant="secondary">{response.autoTag}</Badge>
                        {response.nominated ? <Badge>Nominated</Badge> : null}
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap text-sm">
                      {response.text}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Submitted{" "}
                      {formatTenantSparkDateTime(response.submittedAt)}
                    </p>
                  </article>
                ))}
              </div>
            ) : null}

            {!loading && !query.isError && !locked && !candidates.length ? (
              <div className="rounded-lg border border-dashed p-10 text-center">
                <Sparkles className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
                <p className="font-medium">No approved anonymous candidates</p>
                <p className="text-sm text-muted-foreground">
                  Include eligible responses in moderation before saving this
                  week&apos;s set.
                </p>
              </div>
            ) : null}

            {!loading && !query.isError && !locked && candidates.length ? (
              <FormField
                control={form.control}
                name="selectionTokens"
                render={() => (
                  <FormItem className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <FormLabel>Anonymous response candidates</FormLabel>
                      <Badge variant="outline">
                        {(selectedTokens ?? []).length} of 3 selected
                      </Badge>
                    </div>
                    {candidates.map((candidate, index) => {
                      const checked = (selectedTokens ?? []).includes(
                        candidate.selectionToken,
                      );
                      return (
                        <label
                          key={candidate.selectionToken}
                          className="flex cursor-pointer gap-3 rounded-lg border p-4 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
                        >
                          <Checkbox
                            checked={checked}
                            disabled={
                              mutationPending ||
                              (!checked && (selectedTokens ?? []).length >= 3)
                            }
                            onCheckedChange={(value) =>
                              toggleCandidate(
                                candidate.selectionToken,
                                value === true,
                              )
                            }
                            aria-label={`Select anonymous response ${index + 1}`}
                          />
                          <span className="min-w-0 flex-1 space-y-3">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">
                                Anonymous response {index + 1}
                              </span>
                              <Badge variant="secondary">
                                {candidate.autoTag}
                              </Badge>
                              {candidate.nominated ? (
                                <Badge>Nominated</Badge>
                              ) : null}
                            </span>
                            <span className="block whitespace-pre-wrap text-sm">
                              {candidate.text}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                              {candidate.characterCount} characters · submitted{" "}
                              {formatTenantSparkDateTime(candidate.submittedAt)}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}

            {!loading && !query.isError && !locked && candidates.length ? (
              <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                <Button
                  type="submit"
                  variant="outline"
                  className="gap-2"
                  disabled={mutationPending}
                >
                  <Save className="h-4 w-4" /> Save anonymous selection
                </Button>
                {selection?.id ? (
                  <Button
                    type="button"
                    className="gap-2"
                    disabled={mutationPending || !selectionMatches}
                    onClick={() => setConfirmation("LOCK")}
                  >
                    <LockKeyhole className="h-4 w-4" /> Lock and reveal selected
                    names
                  </Button>
                ) : null}
                {selection?.id && !selectionMatches ? (
                  <p className="w-full text-right text-xs text-muted-foreground">
                    Save the changed anonymous set before locking.
                  </p>
                ) : null}
              </div>
            ) : null}
          </form>
        </Form>

        <Dialog open={Boolean(confirmation)} onOpenChange={changeConfirmation}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {confirmation === "LOCK"
                  ? "Lock this weekly selection?"
                  : "Save this anonymous selection?"}
              </DialogTitle>
              <DialogDescription>
                {confirmation === "LOCK"
                  ? "Locking is final for this workflow. Only the selected names are revealed afterward."
                  : "Names remain hidden. You may review the saved token set before locking it."}
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-lg border bg-muted/30 p-4 text-sm">
              {(selectedTokens ?? []).length} anonymous response
              {(selectedTokens ?? []).length === 1 ? "" : "s"} selected for the
              week starting {weekStart}.
            </div>
            {activeError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>
                  {confirmation === "LOCK"
                    ? "Weekly selection was not locked"
                    : "Anonymous selection was not saved"}
                </AlertTitle>
                <AlertDescription>
                  {getTenantSparkErrorMessage(activeError)} Confirm again to
                  retry.
                </AlertDescription>
              </Alert>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={mutationPending}
                onClick={() => changeConfirmation(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="gap-2"
                disabled={mutationPending}
                onClick={confirm}
              >
                {mutationPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : confirmation === "LOCK" ? (
                  <LockKeyhole className="h-4 w-4" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {mutationPending
                  ? "Saving..."
                  : confirmation === "LOCK"
                    ? "Confirm final lock"
                    : "Confirm save"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default TenantSparkWallSelection;
