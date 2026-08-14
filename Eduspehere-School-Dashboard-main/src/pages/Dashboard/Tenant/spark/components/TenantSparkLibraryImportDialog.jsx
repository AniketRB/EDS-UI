/* eslint-disable react/prop-types */
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { useImportTenantSparkLibrary } from "../hooks/useTenantSpark";
import {
  getSparkImportTemplateUrl,
  parseSparkLibraryFile,
} from "../utils/sparkLibraryImport.utils";

const TenantSparkLibraryImportDialog = ({ onCompleted }) => {
  const mutation = useImportTenantSparkLibrary();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("TEXT");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState([]);
  const [fileError, setFileError] = useState("");

  const resetFile = () => {
    setRows([]);
    setFileName("");
    setFileError("");
    mutation.reset();
  };

  const changeType = (value) => {
    setType(value);
    resetFile();
  };

  const readFile = async (file) => {
    resetFile();
    if (!file) return;
    try {
      const parsed = await parseSparkLibraryFile(file, type);
      setRows(parsed);
      setFileName(file.name);
    } catch (error) {
      setFileError(error.message);
    }
  };

  const importRows = async () => {
    const result = await mutation.mutateAsync({
      import: { type, fileName, rows },
    });
    if (result.errorCount === 0) {
      onCompleted({
        title: "Sparks added to the library",
        message: `${result.importedCount} draft Sparks are ready for review.`,
      });
      setOpen(false);
      resetFile();
    }
  };

  const errors = mutation.data?.errors ?? [];

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (mutation.isPending) return;
        setOpen(nextOpen);
        if (!nextOpen) resetFile();
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="gap-2">
          <Upload className="h-4 w-4" /> Import Excel
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import Sparks into the library</DialogTitle>
          <DialogDescription>
            Download the template for your format, complete it, and upload up to
            500 draft Sparks at once.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <section className="rounded-lg border bg-muted/30 p-4">
            <p className="font-medium">1. Choose a format and template</p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <Select value={type} onValueChange={changeType}>
                <SelectTrigger className="sm:w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TEXT">Plain text</SelectItem>
                  <SelectItem value="MCQ">MCQ poll</SelectItem>
                </SelectContent>
              </Select>
              <Button type="button" variant="outline" asChild>
                <a
                  href={getSparkImportTemplateUrl(type)}
                  download
                  className="gap-2"
                >
                  <Download className="h-4 w-4" />
                  Download {type === "MCQ" ? "MCQ" : "text"} template
                </a>
              </Button>
            </div>
          </section>

          <section>
            <p className="font-medium">2. Upload the completed template</p>
            <Input
              className="mt-2"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(event) => readFile(event.target.files?.[0])}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Maximum 500 rows and 5 MB. Nothing is imported if any row needs
              correction.
            </p>
          </section>

          {fileError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{fileError}</AlertDescription>
            </Alert>
          ) : null}

          {rows.length ? (
            <div className="rounded-lg border p-4">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-primary" />
                <p className="font-medium">
                  {rows.length} Sparks ready to check
                </p>
              </div>
              <div className="mt-3 max-h-40 space-y-2 overflow-y-auto text-sm text-muted-foreground">
                {rows.slice(0, 12).map((row, index) => (
                  <p key={`${row.rowId}-${index}`}>
                    {index + 1}. {row.promptText || "Prompt is blank"}
                  </p>
                ))}
                {rows.length > 12 ? <p>…and {rows.length - 12} more</p> : null}
              </div>
            </div>
          ) : null}

          {errors.length ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>
                {errors.length} row{errors.length === 1 ? "" : "s"} need
                attention
              </AlertTitle>
              <AlertDescription>
                <div className="mt-2 max-h-40 space-y-2 overflow-y-auto">
                  {errors.slice(0, 30).map((error) => (
                    <p key={`${error.rowNumber}-${error.rowId}`}>
                      Row {error.rowNumber}: {error.messages.join("; ")}
                    </p>
                  ))}
                </div>
              </AlertDescription>
            </Alert>
          ) : null}

          {mutation.isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {mutation.error?.response?.data?.message ||
                  "The Spark file could not be checked."}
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
          <Button
            type="button"
            disabled={!rows.length || mutation.isPending}
            onClick={importRows}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {mutation.isPending
              ? "Checking file..."
              : `Import ${rows.length || ""} drafts`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default TenantSparkLibraryImportDialog;
