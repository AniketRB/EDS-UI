/* eslint-disable react/prop-types */
import { handleGetRequest } from "@/api/common.api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Download, FileSpreadsheet, Loader2, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useImportStudents } from "../hooks/useTenantUsers";
import { routes } from "@/utils/app.constants";
import { downloadStudentRosterTemplate, getEligibleRosterClassSections, getRosterClassAvailabilityMessage, parseStudentRosterFile } from "../utils/studentRosterImport.utils";

const emptyManual = { fullName: "", admissionNo: "", rollNo: "", classSectionId: "" };

export default function StudentRosterDialog({ onImported }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("manual");
  const [manual, setManual] = useState(emptyManual);
  const [templateClassId, setTemplateClassId] = useState("");
  const [count, setCount] = useState(30);
  const [students, setStudents] = useState([]);
  const [fileError, setFileError] = useState("");
  const [templatePending, setTemplatePending] = useState(false);
  const mutation = useImportStudents();
  const setupQuery = useQuery({
    queryKey: [...QUERY_KEYS.TENANT.ACADEMIC_SETUP, "student-roster"],
    queryFn: () => handleGetRequest(API_ENDPOINTS.SCHOOL.ACADEMIC_SETUP),
    enabled: open,
    select: (response) => response?.data ?? response,
  });
  const classSections = useMemo(
    () => getEligibleRosterClassSections(setupQuery.data),
    [setupQuery.data],
  );
  const classSelectUnavailable = setupQuery.isLoading || setupQuery.isError || !classSections.length;
  const classPlaceholder = setupQuery.isLoading
    ? "Loading current classes..."
    : setupQuery.isError
      ? "Classes could not be loaded"
      : classSections.length
        ? "Choose current class"
        : "No current classes available";

  const submitManual = async (event) => {
    event.preventDefault();
    const payload = {
      fullName: manual.fullName.trim(),
      classSectionId: manual.classSectionId,
      ...(manual.admissionNo.trim() ? { admissionNo: manual.admissionNo.trim() } : {}),
      ...(manual.rollNo.trim() ? { rollNo: manual.rollNo.trim() } : {}),
    };
    try {
      const response = await mutation.mutateAsync([payload]);
      setManual(emptyManual);
      setOpen(false);
      onImported(response?.data ?? response);
    } catch {
      // The mutation state renders the server's validation message in the dialog.
    }
  };

  const importRoster = async () => {
    try {
      const response = await mutation.mutateAsync(students);
      setStudents([]);
      setOpen(false);
      onImported(response?.data ?? response);
    } catch {
      // Keep the parsed roster visible so the authorised user can correct it.
    }
  };

  const readFile = async (file) => {
    setStudents([]);
    setFileError("");
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setFileError("The roster file must be 2 MB or smaller");
    try {
      setStudents(await parseStudentRosterFile(file));
    } catch (error) {
      setFileError(error.message);
    }
  };

  const selectedTemplateClass = classSections.find((item) => item.id === templateClassId);

  const downloadTemplate = async () => {
    if (!selectedTemplateClass) return;
    setFileError("");
    setTemplatePending(true);
    try {
      await downloadStudentRosterTemplate({ classSection: selectedTemplateClass, count });
    } catch {
      setFileError("The Excel template could not be created. Try again or use a CSV file.");
    } finally {
      setTemplatePending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isPending && setOpen(next)}>
      <DialogTrigger asChild><Button className="gap-2"><UserPlus className="h-4 w-4" /> Add students</Button></DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Add students to the roster</DialogTitle>
          <DialogDescription>Student records are created without login credentials. Names may repeat; permanent student IDs keep records distinct.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
          <Button type="button" variant={mode === "manual" ? "default" : "ghost"} onClick={() => setMode("manual")}>One student</Button>
          <Button type="button" variant={mode === "import" ? "default" : "ghost"} onClick={() => setMode("import")}>Excel or CSV</Button>
        </div>

        {mode === "manual" ? (
          <form onSubmit={submitManual} className="space-y-4">
            <div><label className="text-sm font-medium" htmlFor="student-name">Student name</label><Input id="student-name" className="mt-1.5" value={manual.fullName} onChange={(e) => setManual((value) => ({ ...value, fullName: e.target.value }))} required minLength={2} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="text-sm font-medium" htmlFor="admission-number">Admission number <span className="text-muted-foreground">(optional)</span></label><Input id="admission-number" className="mt-1.5" value={manual.admissionNo} onChange={(e) => setManual((value) => ({ ...value, admissionNo: e.target.value }))} /></div>
              <div><label className="text-sm font-medium" htmlFor="roll-number">Roll number <span className="text-muted-foreground">(optional)</span></label><Input id="roll-number" className="mt-1.5" value={manual.rollNo} onChange={(e) => setManual((value) => ({ ...value, rollNo: e.target.value }))} /></div>
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="student-current-class">Current class and section</label>
              <Select value={manual.classSectionId} disabled={classSelectUnavailable} onValueChange={(value) => setManual((current) => ({ ...current, classSectionId: value }))}>
                <SelectTrigger id="student-current-class" className="mt-1.5"><SelectValue placeholder={classPlaceholder} /></SelectTrigger>
                <SelectContent>{classSections.map((item) => <SelectItem key={item.id} value={item.id}>{item.displayName} · {item.academicYear.name}</SelectItem>)}</SelectContent>
              </Select>
              {setupQuery.isError ? (
                <Alert variant="destructive" className="mt-3"><AlertCircle className="size-4" /><AlertDescription>Current classes could not be loaded. <button type="button" className="font-semibold underline" onClick={() => setupQuery.refetch()}>Try again</button>.</AlertDescription></Alert>
              ) : !setupQuery.isLoading && !classSections.length ? (
                <Alert className="mt-3 border-amber-200 bg-amber-50 text-amber-950"><AlertCircle className="size-4" /><AlertDescription>{getRosterClassAvailabilityMessage(setupQuery.data)} <Link className="font-semibold underline" to={routes.TENANT.routes.academicSetup.path} onClick={() => setOpen(false)}>Open Academic Structure</Link>.</AlertDescription></Alert>
              ) : null}
            </div>
            {mutation.isError ? <Alert variant="destructive"><AlertDescription>{mutation.error?.message || "Student could not be added"}</AlertDescription></Alert> : null}
            <Button type="submit" className="w-full" disabled={mutation.isPending || !manual.classSectionId || manual.fullName.trim().length < 2}>{mutation.isPending ? "Adding student..." : "Add to roster"}</Button>
          </form>
        ) : (
          <div className="space-y-5">
            <section className="rounded-xl border bg-muted/40 p-4">
              <h3 className="font-medium">1. Create a prefilled Excel template</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_130px_auto]">
                <Select value={templateClassId} disabled={classSelectUnavailable} onValueChange={setTemplateClassId}><SelectTrigger><SelectValue placeholder={classPlaceholder} /></SelectTrigger><SelectContent>{classSections.map((item) => <SelectItem key={item.id} value={item.id}>{item.displayName}</SelectItem>)}</SelectContent></Select>
                <Input type="number" min="1" max="500" value={count} onChange={(e) => setCount(Math.max(1, Math.min(500, Number(e.target.value) || 1)))} aria-label="Number of student rows" />
                <Button type="button" variant="outline" disabled={!selectedTemplateClass || templatePending} onClick={downloadTemplate}>{templatePending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} {templatePending ? "Creating..." : "Template"}</Button>
              </div>
            </section>
            <section>
              <h3 className="font-medium">2. Upload the completed file</h3>
              <Input className="mt-2" type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={(e) => readFile(e.target.files?.[0])} />
              <p className="mt-1 text-xs text-muted-foreground">Maximum 500 students and 2 MB. The whole batch is rejected if any row conflicts.</p>
            </section>
            {fileError ? <Alert variant="destructive"><AlertDescription>{fileError}</AlertDescription></Alert> : null}
            {students.length ? <div className="rounded-xl border p-4"><p className="font-medium">{students.length} students ready</p><div className="mt-2 max-h-40 overflow-y-auto text-sm text-muted-foreground">{students.slice(0, 12).map((student, index) => <p key={`${student.fullName}-${index}`}>{index + 1}. {student.fullName}{student.admissionNo ? ` · ${student.admissionNo}` : " · EduSphere ID will be generated"}</p>)}{students.length > 12 ? <p>…and {students.length - 12} more</p> : null}</div></div> : null}
            {mutation.isError ? <Alert variant="destructive"><AlertDescription>{mutation.error?.message || "Students could not be imported"}</AlertDescription></Alert> : null}
            <Button type="button" className="w-full" disabled={!students.length || mutation.isPending} onClick={importRoster}>{mutation.isPending ? <><Loader2 className="h-4 w-4 animate-spin" /> Importing...</> : <><FileSpreadsheet className="h-4 w-4" /> Import {students.length || ""} students</>}</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
