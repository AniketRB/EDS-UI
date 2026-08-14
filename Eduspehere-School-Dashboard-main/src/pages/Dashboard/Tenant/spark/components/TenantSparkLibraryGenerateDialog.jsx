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
import { useGenerateTenantSparkLibrary } from "../hooks/useTenantSpark";

const defaults = {
  type: "TEXT",
  count: 5,
  theme: "",
  gradeBand: "",
  tone: "positive and age-appropriate",
  context: "",
};

const TenantSparkLibraryGenerateDialog = ({ onCompleted }) => {
  const mutation = useGenerateTenantSparkLibrary();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(defaults);

  const update = (key, value) =>
    setValues((current) => ({ ...current, [key]: value }));

  const generate = async () => {
    const result = await mutation.mutateAsync({ generation: values });
    onCompleted({
      title: "AI Spark drafts created",
      message:
        result.duplicateCount > 0
          ? `${result.createdCount} drafts were added; ${result.duplicateCount} duplicates were skipped.`
          : `${result.createdCount} drafts are ready for human review.`,
    });
    setOpen(false);
    setValues(defaults);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (mutation.isPending) return;
        setOpen(nextOpen);
        if (!nextOpen) mutation.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" className="gap-2">
          <Sparkles className="h-4 w-4" /> Generate with AI
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Generate Spark drafts with AI</DialogTitle>
          <DialogDescription>
            AI suggestions are saved as drafts. A staff member must review and
            mark them ready before they can be scheduled.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium" htmlFor="spark-ai-type">
              Format
            </label>
            <Select
              value={values.type}
              onValueChange={(value) => update("type", value)}
            >
              <SelectTrigger id="spark-ai-type" className="mt-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TEXT">Plain text</SelectItem>
                <SelectItem value="MCQ">MCQ poll</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="spark-ai-count">
              Number of drafts
            </label>
            <Input
              id="spark-ai-count"
              className="mt-1.5"
              type="number"
              min="1"
              max="10"
              value={values.count}
              onChange={(event) =>
                update(
                  "count",
                  Math.max(1, Math.min(10, Number(event.target.value) || 1)),
                )
              }
            />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="spark-ai-theme">
              Theme
            </label>
            <Input
              id="spark-ai-theme"
              className="mt-1.5"
              placeholder="Kindness, curiosity, teamwork…"
              value={values.theme}
              onChange={(event) => update("theme", event.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="spark-ai-grade">
              Grade or age band
            </label>
            <Input
              id="spark-ai-grade"
              className="mt-1.5"
              placeholder="Grades 6–8"
              value={values.gradeBand}
              onChange={(event) => update("gradeBand", event.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-sm font-medium" htmlFor="spark-ai-tone">
              Tone
            </label>
            <Input
              id="spark-ai-tone"
              className="mt-1.5"
              value={values.tone}
              onChange={(event) => update("tone", event.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-sm font-medium" htmlFor="spark-ai-context">
              Additional context{" "}
              <span className="text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="spark-ai-context"
              className="mt-1.5"
              rows={3}
              placeholder="School values, a current classroom topic, or wording to avoid"
              value={values.context}
              onChange={(event) => update("context", event.target.value)}
            />
          </div>
        </div>

        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {mutation.error?.response?.data?.message ||
                "AI drafts could not be generated."}
            </AlertDescription>
          </Alert>
        ) : null}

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
            disabled={
              mutation.isPending ||
              values.theme.trim().length < 2 ||
              !values.gradeBand.trim()
            }
            onClick={generate}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {mutation.isPending ? "Generating drafts..." : "Generate drafts"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TenantSparkLibraryGenerateDialog;
