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
import { AlertCircle, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useUpdateTenantSparkLibraryItem } from "../hooks/useTenantSpark";

const valuesFor = (item) => ({
  promptText: item.promptText,
  category: item.category ?? "",
  gradeBand: item.gradeBand ?? "",
  notes: item.notes ?? "",
  options: item.type === "MCQ" ? [...item.options] : [],
  status: item.status,
});

const TenantSparkLibraryEditDialog = ({ item, onCompleted }) => {
  const mutation = useUpdateTenantSparkLibraryItem();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(() => valuesFor(item));
  const update = (key, value) =>
    setValues((current) => ({ ...current, [key]: value }));

  const save = async () => {
    await mutation.mutateAsync({
      itemId: item.id,
      payload: {
        item: {
          ...values,
          category: values.category.trim() || null,
          gradeBand: values.gradeBand.trim() || null,
          notes: values.notes.trim() || null,
          options: values.options
            .map((option) => option.trim())
            .filter(Boolean),
        },
      },
    });
    onCompleted({
      title: "Spark draft updated",
      message:
        values.status === "READY"
          ? "The Spark is ready to schedule."
          : "The Spark remains in the library.",
    });
    setOpen(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (mutation.isPending) return;
        setOpen(nextOpen);
        if (nextOpen) setValues(valuesFor(item));
        else mutation.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline" className="gap-2">
          <Pencil className="h-3.5 w-3.5" /> Review
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Review library Spark</DialogTitle>
          <DialogDescription>
            Check the wording and options before marking this Spark ready.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label
              className="text-sm font-medium"
              htmlFor={`spark-library-prompt-${item.id}`}
            >
              Prompt
            </label>
            <Textarea
              id={`spark-library-prompt-${item.id}`}
              className="mt-1.5"
              rows={4}
              value={values.promptText}
              onChange={(event) => update("promptText", event.target.value)}
            />
          </div>

          {item.type === "MCQ" ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Poll choices</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={values.options.length >= 8}
                  onClick={() => update("options", [...values.options, ""])}
                >
                  <Plus className="h-3.5 w-3.5" /> Add choice
                </Button>
              </div>
              {values.options.map((option, index) => (
                <div key={index} className="flex gap-2">
                  <Input
                    aria-label={`Choice ${index + 1}`}
                    value={option}
                    onChange={(event) =>
                      update(
                        "options",
                        values.options.map((current, optionIndex) =>
                          optionIndex === index ? event.target.value : current,
                        ),
                      )
                    }
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Remove choice ${index + 1}`}
                    disabled={values.options.length <= 2}
                    onClick={() =>
                      update(
                        "options",
                        values.options.filter(
                          (_, optionIndex) => optionIndex !== index,
                        ),
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                className="text-sm font-medium"
                htmlFor={`spark-library-category-${item.id}`}
              >
                Category
              </label>
              <Input
                id={`spark-library-category-${item.id}`}
                className="mt-1.5"
                value={values.category}
                onChange={(event) => update("category", event.target.value)}
              />
            </div>
            <div>
              <label
                className="text-sm font-medium"
                htmlFor={`spark-library-grade-${item.id}`}
              >
                Grade or age band
              </label>
              <Input
                id={`spark-library-grade-${item.id}`}
                className="mt-1.5"
                value={values.gradeBand}
                onChange={(event) => update("gradeBand", event.target.value)}
              />
            </div>
          </div>

          <div>
            <label
              className="text-sm font-medium"
              htmlFor={`spark-library-notes-${item.id}`}
            >
              Internal notes
            </label>
            <Textarea
              id={`spark-library-notes-${item.id}`}
              className="mt-1.5"
              rows={2}
              value={values.notes}
              onChange={(event) => update("notes", event.target.value)}
            />
          </div>

          <div>
            <label
              className="text-sm font-medium"
              htmlFor={`spark-library-status-${item.id}`}
            >
              Review status
            </label>
            <Select
              value={values.status}
              onValueChange={(value) => update("status", value)}
            >
              <SelectTrigger
                id={`spark-library-status-${item.id}`}
                className="mt-1.5"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="READY">Ready to schedule</SelectItem>
                <SelectItem value="RETIRED">Retired</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {mutation.isError ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              {mutation.error?.response?.data?.message ||
                "The Spark draft could not be updated."}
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
              values.promptText.trim().length < 10 ||
              (item.type === "MCQ" &&
                values.options.filter((option) => option.trim()).length < 2)
            }
            onClick={save}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : null}
            {mutation.isPending ? "Saving..." : "Save review"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TenantSparkLibraryEditDialog;
