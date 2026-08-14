/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { AlertCircle, CalendarDays, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useScheduleTenantSparkLibrary } from "../hooks/useTenantSpark";

const isoDate = (date) => date.toISOString().slice(0, 10);
const tomorrow = () => {
  const value = new Date();
  value.setUTCDate(value.getUTCDate() + 1);
  return isoDate(value);
};
const weekdays = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
];

const TenantSparkLibraryScheduleDialog = ({
  selectedItems,
  classes,
  teacher,
  perClassEnabled,
  onCompleted,
  triggerLabel,
  triggerSize,
}) => {
  const mutation = useScheduleTenantSparkLibrary();
  const [open, setOpen] = useState(false);
  const [audienceScope, setAudienceScope] = useState(
    teacher ? "CLASSES" : "GLOBAL",
  );
  const [classSectionIds, setClassSectionIds] = useState([]);
  const [startDate, setStartDate] = useState(tomorrow);
  const [selectedWeekdays, setSelectedWeekdays] = useState([1, 2, 3, 4, 5]);
  const [excludedText, setExcludedText] = useState("");

  const excludedDates = useMemo(
    () => [
      ...new Set(
        excludedText
          .split(/[\s,]+/)
          .map((value) => value.trim())
          .filter(Boolean),
      ),
    ],
    [excludedText],
  );
  const preview = mutation.data?.committed === false ? mutation.data : null;
  const readyItems = selectedItems.filter((item) => item.status === "READY");
  const isSingleItem = readyItems.length === 1;
  const validAudience =
    audienceScope === "GLOBAL" || classSectionIds.length > 0;

  const payload = (commit) => ({
    schedule: {
      itemIds: readyItems.map((item) => item.id),
      audience:
        audienceScope === "GLOBAL"
          ? { scope: "GLOBAL" }
          : { scope: "CLASSES", classSectionIds },
      startDate,
      weekdays: selectedWeekdays,
      excludedDates,
      commit,
    },
  });

  const resetPreview = () => mutation.reset();
  const previewSchedule = () => mutation.mutate(payload(false));
  const commitSchedule = async () => {
    const result = await mutation.mutateAsync(payload(true));
    onCompleted({
      title: "Spark schedule created",
      message: `${result.scheduledCount} Sparks were placed on the calendar.`,
    });
    setOpen(false);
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
        <Button
          type="button"
          variant="outline"
          size={triggerSize}
          className="gap-2"
          disabled={!readyItems.length}
        >
          <CalendarDays className="h-4 w-4" />
          {triggerLabel ?? `Schedule ${readyItems.length || ""} selected`}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isSingleItem ? "Schedule this Spark" : "Build a Spark schedule"}
          </DialogTitle>
          <DialogDescription>
            {isSingleItem
              ? "Choose its audience and date. Occupied or excluded dates are skipped automatically."
              : "The system places one selected Spark on each available day and skips occupied or excluded dates."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                className="text-sm font-medium"
                htmlFor="spark-schedule-audience"
              >
                Audience
              </label>
              <Select
                value={audienceScope}
                disabled={teacher}
                onValueChange={(value) => {
                  setAudienceScope(value);
                  resetPreview();
                }}
              >
                <SelectTrigger id="spark-schedule-audience" className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {!teacher ? (
                    <SelectItem value="GLOBAL">Entire school</SelectItem>
                  ) : null}
                  {perClassEnabled ? (
                    <SelectItem value="CLASSES">Specific classes</SelectItem>
                  ) : null}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label
                className="text-sm font-medium"
                htmlFor="spark-schedule-start"
              >
                Start date
              </label>
              <Input
                id="spark-schedule-start"
                className="mt-1.5"
                type="date"
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  resetPreview();
                }}
              />
            </div>
          </div>

          {audienceScope === "CLASSES" ? (
            <div>
              <p className="text-sm font-medium">Classes</p>
              <div className="mt-2 grid max-h-36 gap-2 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
                {classes.map((item) => (
                  <label
                    key={item.id}
                    className="flex items-center gap-2 text-sm"
                  >
                    <Checkbox
                      checked={classSectionIds.includes(item.id)}
                      onCheckedChange={(checked) => {
                        setClassSectionIds((current) =>
                          checked
                            ? [...new Set([...current, item.id])]
                            : current.filter((id) => id !== item.id),
                        );
                        resetPreview();
                      }}
                    />
                    <span>{item.displayName}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          <div>
            <p className="text-sm font-medium">Publishing weekdays</p>
            <div className="mt-2 flex flex-wrap gap-4">
              {weekdays.map((day) => (
                <label
                  key={day.value}
                  className="flex items-center gap-2 text-sm"
                >
                  <Checkbox
                    checked={selectedWeekdays.includes(day.value)}
                    onCheckedChange={(checked) => {
                      setSelectedWeekdays((current) =>
                        checked
                          ? [...new Set([...current, day.value])].sort()
                          : current.filter((value) => value !== day.value),
                      );
                      resetPreview();
                    }}
                  />
                  <span>{day.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label
              className="text-sm font-medium"
              htmlFor="spark-schedule-exclusions"
            >
              Dates to skip{" "}
              <span className="text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="spark-schedule-exclusions"
              className="mt-1.5"
              rows={2}
              placeholder="2026-08-15, 2026-10-02"
              value={excludedText}
              onChange={(event) => {
                setExcludedText(event.target.value);
                resetPreview();
              }}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Enter dates as YYYY-MM-DD, separated by commas or new lines.
            </p>
          </div>

          {preview ? (
            <div className="rounded-lg border p-4">
              <p className="font-medium">
                Calendar preview · {preview.plan.length} Sparks
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {preview.skippedDateCount} unavailable date
                {preview.skippedDateCount === 1 ? "" : "s"} skipped.
              </p>
              <div className="mt-3 max-h-52 space-y-2 overflow-y-auto">
                {preview.plan.map((row, index) => (
                  <div
                    key={`${row.libraryItemId}-${row.promptDate}`}
                    className="grid gap-1 text-sm sm:grid-cols-[90px_1fr]"
                  >
                    <span className="font-medium">{row.promptDate}</span>
                    <span className="text-muted-foreground">
                      {index + 1}. {row.promptText}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {selectedItems.length !== readyItems.length ? (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Draft or retired selections are excluded. Only the{" "}
                {readyItems.length} ready Sparks will be scheduled.
              </AlertDescription>
            </Alert>
          ) : null}

          {mutation.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Schedule could not be prepared</AlertTitle>
              <AlertDescription>
                {mutation.error?.response?.data?.message ||
                  "Check the audience and dates, then try again."}
              </AlertDescription>
            </Alert>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          {preview ? (
            <Button
              type="button"
              disabled={mutation.isPending}
              onClick={commitSchedule}
            >
              {mutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CalendarDays className="h-4 w-4" />
              )}
              {mutation.isPending ? "Creating schedule..." : "Confirm schedule"}
            </Button>
          ) : (
            <Button
              type="button"
              disabled={
                mutation.isPending ||
                !readyItems.length ||
                !validAudience ||
                !startDate ||
                !selectedWeekdays.length
              }
              onClick={previewSchedule}
            >
              {mutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              {mutation.isPending ? "Checking dates..." : "Preview schedule"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TenantSparkLibraryScheduleDialog;
