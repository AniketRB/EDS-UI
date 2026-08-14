/* eslint-disable react/prop-types */
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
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
import {
  ChevronDown,
  ChevronUp,
  CirclePlus,
  Copy,
  GripVertical,
  Images,
  Trash2,
} from "lucide-react";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { QuizRichTextEditor } from "./QuizRichText";

const trueFalseOptions = () => [
  { text: "True", imageAssetId: "", isCorrect: true },
  { text: "False", imageAssetId: "", isCorrect: false },
];

const TenantQuizQuestionEditor = ({
  index,
  canRemove,
  canMoveUp = false,
  canMoveDown = false,
  disabled,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  onRemove,
  mediaById = {},
  onChooseQuestionImage,
  onChooseOptionImage,
}) => {
  const form = useFormContext();
  const type = useWatch({
    control: form.control,
    name: `questions.${index}.type`,
  });
  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: `questions.${index}.options`,
  });
  const optionError =
    form.formState.errors.questions?.[index]?.options?.message;

  const chooseCorrect = (optionIndex) => {
    fields.forEach((_option, currentIndex) => {
      form.setValue(
        `questions.${index}.options.${currentIndex}.isCorrect`,
        currentIndex === optionIndex,
        { shouldDirty: true, shouldValidate: true },
      );
    });
  };

  return (
    <fieldset
      className="space-y-5 rounded-2xl border bg-background p-4 shadow-sm sm:p-6"
      disabled={disabled}
    >
      <legend className="sr-only">Question {index + 1}</legend>
      <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <GripVertical
            className="hidden h-4 w-4 text-muted-foreground sm:block"
            aria-hidden="true"
          />
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
            {index + 1}
          </span>
          <div className="min-w-0">
            <p className="font-semibold">Question {index + 1}</p>
            <p className="truncate text-xs text-muted-foreground">
              {type === "TRUE_FALSE" ? "True or false" : "Multiple choice"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={`Move question ${index + 1} up`}
            disabled={disabled || !canMoveUp}
            onClick={onMoveUp}
          >
            <ChevronUp className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={`Move question ${index + 1} down`}
            disabled={disabled || !canMoveDown}
            onClick={onMoveDown}
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="gap-2"
            disabled={disabled || !onDuplicate}
            onClick={onDuplicate}
          >
            <Copy className="h-4 w-4" /> Duplicate
          </Button>
          {canRemove ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="text-destructive"
              aria-label={`Remove question ${index + 1}`}
              onClick={onRemove}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          ) : null}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_11rem]">
        <FormField
          control={form.control}
          name={`questions.${index}.text`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Question</FormLabel>
              <FormControl>
                <QuizRichTextEditor
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={disabled}
                  label={`Question ${index + 1}`}
                />
              </FormControl>
              <FormDescription>
                Use headings, emphasis, lists, quotes, or code where they help
                students read the question clearly.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`questions.${index}.type`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Type</FormLabel>
              <Select
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value);
                  if (value === "TRUE_FALSE") replace(trueFalseOptions());
                  if (value === "MULTIPLE_CHOICE") {
                    replace([
                      { text: "", imageAssetId: "", isCorrect: true },
                      { text: "", imageAssetId: "", isCorrect: false },
                    ]);
                  }
                }}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="MULTIPLE_CHOICE">
                    Multiple choice
                  </SelectItem>
                  <SelectItem value="TRUE_FALSE">True / False</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name={`questions.${index}.imageAssetId`}
        render={({ field }) => {
          const media = mediaById[field.value];
          return (
            <FormItem>
              <FormLabel>Question image (optional)</FormLabel>
              {field.value && media ? (
                <div className="flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center">
                  <img
                    src={media.url}
                    alt={media.label || ""}
                    className="h-28 w-full rounded-lg bg-muted object-contain sm:w-40"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {media.label || "Quiz image"}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="mt-2"
                      onClick={onChooseQuestionImage}
                    >
                      Choose another
                    </Button>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Remove question image"
                    onClick={() => field.onChange("")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="h-20 w-full gap-2 border-dashed"
                  onClick={onChooseQuestionImage}
                >
                  <Images className="h-5 w-5" />
                  Choose or upload from Media Vault
                </Button>
              )}
              <FormDescription>
                Add visual context without duplicating uploaded files.
              </FormDescription>
              <FormMessage />
            </FormItem>
          );
        }}
      />

      <div className="space-y-3">
        <div>
          <FormLabel>Answer choices</FormLabel>
          <FormDescription>Select exactly one correct answer.</FormDescription>
        </div>
        {fields.map((option, optionIndex) => (
          <div
            key={option.id}
            className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[auto_minmax(0,1fr)_11rem_auto] sm:items-start"
          >
            <FormField
              control={form.control}
              name={`questions.${index}.options.${optionIndex}.isCorrect`}
              render={({ field }) => (
                <FormItem className="flex h-10 items-center gap-2 space-y-0 rounded-md border px-3">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      aria-label={`Mark option ${optionIndex + 1} correct`}
                      onCheckedChange={() => chooseCorrect(optionIndex)}
                    />
                  </FormControl>
                  <FormLabel className="cursor-pointer text-xs font-medium">
                    Correct
                  </FormLabel>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={`questions.${index}.options.${optionIndex}.text`}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      {...field}
                      disabled={disabled || type === "TRUE_FALSE"}
                      maxLength={1000}
                      aria-label={`Option ${optionIndex + 1}`}
                      placeholder={`Option ${optionIndex + 1} text`}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name={`questions.${index}.options.${optionIndex}.imageAssetId`}
              render={({ field }) => {
                const media = mediaById[field.value];
                return (
                  <FormItem>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full justify-start overflow-hidden"
                      onClick={() => onChooseOptionImage(optionIndex)}
                    >
                      {field.value && media ? (
                        <>
                          <img
                            src={media.url}
                            alt=""
                            className="mr-2 h-6 w-8 rounded object-cover"
                          />
                          <span className="truncate">
                            {media.label || "Selected image"}
                          </span>
                        </>
                      ) : (
                        <>
                          <Images className="mr-2 h-4 w-4" />
                          Option image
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
                );
              }}
            />
            {type === "MULTIPLE_CHOICE" ? (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Remove option ${optionIndex + 1}`}
                disabled={disabled || fields.length <= 2}
                onClick={() => remove(optionIndex)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        ))}
        {optionError ? (
          <p className="text-sm font-medium text-destructive">{optionError}</p>
        ) : null}
        {type === "MULTIPLE_CHOICE" && fields.length < 6 ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-2"
            onClick={() =>
              append({ text: "", imageAssetId: "", isCorrect: false })
            }
          >
            <CirclePlus className="h-4 w-4" /> Add choice
          </Button>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-[8rem_minmax(0,1fr)]">
        <FormField
          control={form.control}
          name={`questions.${index}.points`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Points</FormLabel>
              <FormControl>
                <Input {...field} type="number" min={1} max={100} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`questions.${index}.explanation`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Explanation (revealed with answer key)</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  maxLength={4000}
                  placeholder="Optional learning explanation"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

    </fieldset>
  );
};

export default TenantQuizQuestionEditor;
