/* eslint-disable react/prop-types */
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CirclePlus, ListChecks } from "lucide-react";
import { useState } from "react";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import TenantMediaVaultDialog from "../../media-vault/components/TenantMediaVaultDialog";
import { useTenantMediaVault } from "../../media-vault/hooks/useTenantMediaVault";
import { newTenantQuizQuestion } from "../utils/tenantQuizzes.utils";
import TenantQuizAiQuestionDialog from "./TenantQuizAiQuestionDialog";
import TenantQuizQuestionEditor from "./TenantQuizQuestionEditor";

const cloneQuestion = (question) =>
  JSON.parse(JSON.stringify(question ?? newTenantQuizQuestion()));

const TenantQuizQuestionsStep = ({ disabled }) => {
  const form = useFormContext();
  const [bulkPoints, setBulkPoints] = useState("1");
  const [vaultOpen, setVaultOpen] = useState(false);
  const [vaultTarget, setVaultTarget] = useState(null);
  const [selectedMedia, setSelectedMedia] = useState({});
  const mediaQuery = useTenantMediaVault(true, "IMAGE");
  const questions = useFieldArray({
    control: form.control,
    name: "questions",
  });
  const values =
    useWatch({ control: form.control, name: "questions" }) ?? [];
  const classSectionId = useWatch({
    control: form.control,
    name: "classSectionId",
  });
  const classSubjectId = useWatch({
    control: form.control,
    name: "classSubjectId",
  });
  const mediaById = Object.fromEntries(
    [...(mediaQuery.data?.items ?? []), ...Object.values(selectedMedia)].map(
      (item) => [item.id, item],
    ),
  );
  const totalPoints = values.reduce(
    (sum, question) => sum + (Number(question?.points) || 0),
    0,
  );

  const duplicate = (index) => {
    if (questions.fields.length >= 50) return;
    questions.insert(index + 1, cloneQuestion(form.getValues(`questions.${index}`)));
  };

  const applyPointsToAll = () => {
    const points = Math.min(100, Math.max(1, Number(bulkPoints) || 1));
    questions.fields.forEach((_question, index) => {
      form.setValue(`questions.${index}.points`, points, {
        shouldDirty: true,
        shouldValidate: true,
      });
    });
    setBulkPoints(String(points));
  };

  const openVault = (target) => {
    setVaultTarget(target);
    setVaultOpen(true);
  };

  const chooseMedia = (item) => {
    if (!vaultTarget) return;
    const path =
      vaultTarget.kind === "question"
        ? `questions.${vaultTarget.questionIndex}.imageAssetId`
        : `questions.${vaultTarget.questionIndex}.options.${vaultTarget.optionIndex}.imageAssetId`;
    form.setValue(path, item.id, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setSelectedMedia((current) => ({ ...current, [item.id]: item }));
    setVaultOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ListChecks className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold">Question outline</p>
            <div className="mt-1 flex flex-wrap gap-2">
              <Badge variant="outline">
                {questions.fields.length} question
                {questions.fields.length === 1 ? "" : "s"}
              </Badge>
              <Badge variant="outline">{totalPoints} total points</Badge>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <TenantQuizAiQuestionDialog
            classSectionId={classSectionId}
            classSubjectId={classSubjectId}
            disabled={disabled || questions.fields.length >= 50}
            onGenerated={(question) => questions.append(question)}
          />
          <Button
            type="button"
            className="gap-2 sm:self-center"
            disabled={disabled || questions.fields.length >= 50}
            onClick={() => questions.append(newTenantQuizQuestion())}
          >
            <CirclePlus className="h-4 w-4" /> Add question
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border bg-background p-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium">Bulk scoring</p>
          <p className="text-xs text-muted-foreground">
            Apply one point value to every question, then fine-tune individually.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={1}
            max={100}
            value={bulkPoints}
            aria-label="Points for every question"
            className="w-20"
            onChange={(event) => setBulkPoints(event.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={applyPointsToAll}
          >
            Apply to all
          </Button>
        </div>
      </div>

      {form.formState.errors.questions?.root?.message ? (
        <p className="text-sm font-medium text-destructive">
          {form.formState.errors.questions.root.message}
        </p>
      ) : null}

      <div className="space-y-5">
        {questions.fields.map((question, index) => (
          <TenantQuizQuestionEditor
            key={question.id}
            index={index}
            canRemove={questions.fields.length > 1}
            canMoveUp={index > 0}
            canMoveDown={index < questions.fields.length - 1}
            disabled={disabled}
            onDuplicate={() => duplicate(index)}
            onMoveUp={() => questions.move(index, index - 1)}
            onMoveDown={() => questions.move(index, index + 1)}
            onRemove={() => questions.remove(index)}
            mediaById={mediaById}
            onChooseQuestionImage={() =>
              openVault({ kind: "question", questionIndex: index })
            }
            onChooseOptionImage={(optionIndex) =>
              openVault({
                kind: "option",
                questionIndex: index,
                optionIndex,
              })
            }
          />
        ))}
      </div>

      <Button
        type="button"
        variant="outline"
        className="h-12 w-full gap-2 border-dashed"
        disabled={disabled || questions.fields.length >= 50}
        onClick={() => questions.append(newTenantQuizQuestion())}
      >
        <CirclePlus className="h-4 w-4" /> Add another question
      </Button>

      <TenantMediaVaultDialog
        open={vaultOpen}
        onOpenChange={setVaultOpen}
        onSelect={chooseMedia}
        selectedAssetId={
          vaultTarget?.kind === "question"
            ? form.getValues(
                `questions.${vaultTarget?.questionIndex ?? 0}.imageAssetId`,
              )
            : form.getValues(
                `questions.${vaultTarget?.questionIndex ?? 0}.options.${vaultTarget?.optionIndex ?? 0}.imageAssetId`,
              )
        }
      />
    </div>
  );
};

export default TenantQuizQuestionsStep;
