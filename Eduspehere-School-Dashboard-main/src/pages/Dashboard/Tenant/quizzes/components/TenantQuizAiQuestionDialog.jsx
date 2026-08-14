/* eslint-disable react/prop-types */
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { useGenerateTenantQuizQuestion } from "../hooks/useTenantQuizzes";
import { getTenantQuizErrorMessage } from "../utils/tenantQuizzes.utils";

const TenantQuizAiQuestionDialog = ({
  classSectionId,
  classSubjectId,
  disabled,
  onGenerated,
}) => {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("MULTIPLE_CHOICE");
  const [prompt, setPrompt] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [points, setPoints] = useState("1");
  const [localError, setLocalError] = useState("");
  const mutation = useGenerateTenantQuizQuestion();

  const generate = async () => {
    const normalizedPrompt = prompt.trim();
    if (normalizedPrompt.length < 3) {
      setLocalError("Describe what the question should assess.");
      return;
    }
    setLocalError("");
    mutation.reset();
    try {
      const question = await mutation.mutateAsync({
        classSectionId,
        classSubjectId,
        type,
        prompt: normalizedPrompt,
        difficulty,
        points: Math.min(100, Math.max(1, Number(points) || 1)),
      });
      onGenerated({
        ...question,
        imageAssetId: question.imageAssetId ?? "",
        explanation: question.explanation ?? "",
        options: question.options.map((option) => ({
          ...option,
          imageAssetId: option.imageAssetId ?? "",
        })),
      });
      setOpen(false);
      setPrompt("");
      mutation.reset();
    } catch {
      // The editable prompt remains available for a safe retry.
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (mutation.isPending) return;
        setOpen(nextOpen);
        if (!nextOpen) {
          setLocalError("");
          mutation.reset();
        }
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          disabled={disabled || !classSectionId || !classSubjectId}
        >
          <Sparkles className="h-4 w-4" /> Generate with AI
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Generate an editable question</DialogTitle>
          <DialogDescription>
            Describe the learning outcome or topic. The generated question is
            added as a draft for you to review and change.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="ai-question-type">Question type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger id="ai-question-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MULTIPLE_CHOICE">
                  Multiple choice
                </SelectItem>
                <SelectItem value="TRUE_FALSE">True / False</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ai-question-points">Points</Label>
            <Input
              id="ai-question-points"
              type="number"
              min={1}
              max={100}
              value={points}
              onChange={(event) => setPoints(event.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="ai-question-prompt">What should it assess?</Label>
          <Textarea
            id="ai-question-prompt"
            rows={5}
            maxLength={2000}
            value={prompt}
            placeholder="For example: Test whether students can distinguish photosynthesis from respiration using a real-world plant scenario."
            onChange={(event) => setPrompt(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            The selected class and subject provide the academic context.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="ai-question-difficulty">Difficulty</Label>
          <Select value={difficulty} onValueChange={setDifficulty}>
            <SelectTrigger id="ai-question-difficulty">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="easy">Easy</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="hard">Hard</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {localError || mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {localError ||
                getTenantQuizErrorMessage(mutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}

        <Alert className="bg-muted/30">
          <Sparkles className="h-4 w-4" />
          <AlertDescription>
            AI can make mistakes. Check the wording, answer key, and age
            suitability before publishing.
          </AlertDescription>
        </Alert>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="gap-2"
            disabled={mutation.isPending}
            onClick={generate}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {mutation.isPending ? "Generating..." : "Generate question"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TenantQuizAiQuestionDialog;
