import { handlePatchRequest } from "@/api/common.api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/app.constants";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Save, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useOutletContext, useParams } from "react-router-dom";
import TenantErrorState from "../components/TenantErrorState";
import { useTenantStudentProfile } from "./hooks/useTenantStudentProfile";

const empty = {
  fullName: "",
  admissionNo: "",
  rollNo: "",
  phone: "",
  gender: "",
  dateOfBirth: "",
  guardianName: "",
  guardianPhone: "",
};

const nullable = (value) => value.trim() || null;

export default function TenantStudentProfileEdit() {
  const { studentUserId } = useParams();
  const { tenantContext } = useOutletContext();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useTenantStudentProfile(studentUserId, true);
  const [step, setStep] = useState(0);
  const [values, setValues] = useState(empty);

  useEffect(() => {
    if (!query.data) return;
    const { student } = query.data;
    setValues({
      fullName: student.fullName || "",
      admissionNo: student.admissionNo || "",
      rollNo: student.rollNo || "",
      phone: student.contact?.phone || "",
      gender: student.gender || "",
      dateOfBirth: student.dateOfBirth?.slice(0, 10) || "",
      guardianName: student.contact?.guardianName || "",
      guardianPhone: student.contact?.guardianPhone || "",
    });
  }, [query.data]);

  const mutation = useMutation({
    mutationFn: () =>
      handlePatchRequest(API_ENDPOINTS.SCHOOL.STUDENT_PROFILE(studentUserId), {
        profile: {
          fullName: values.fullName.trim(),
          admissionNo: nullable(values.admissionNo),
          rollNo: nullable(values.rollNo),
          phone: nullable(values.phone),
          gender: values.gender || null,
          dateOfBirth: values.dateOfBirth || null,
          guardianName: nullable(values.guardianName),
          guardianPhone: nullable(values.guardianPhone),
        },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TENANT.STUDENT_PROFILE(studentUserId) });
      navigate(routes.TENANT.routes.studentProfile.getPath(studentUserId), { replace: true });
    },
  });

  if (query.isLoading) return <div className="h-72 animate-pulse rounded-xl bg-muted" />;
  if (query.isError) return <TenantErrorState error={query.error} onRetry={query.refetch} title="Student record is unavailable" />;
  if (!query.data.allowedActions.editProfile || !["PRINCIPAL", "SCHOOL_ADMIN"].includes(tenantContext?.user?.kind)) {
    return <Navigate to={routes.CORE.FORBIDDEN} replace />;
  }

  const set = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }));
  const student = query.data.student;
  const steps = ["Official identity", "Contact & guardian", "Review"];

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-28">
      <Button asChild variant="ghost" className="-ml-3"><Link to={routes.TENANT.routes.studentProfile.getPath(studentUserId)}><ArrowLeft className="h-4 w-4" /> Back to profile</Link></Button>
      <header className="rounded-2xl border bg-card p-5 sm:p-7">
        <p className="text-sm font-medium text-primary">Authorized correction</p>
        <h1 className="mt-1 text-2xl font-semibold">Edit {student.fullName}’s student record</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Official changes are school-controlled, tenant-scoped, audited, and followed by a student notification.</p>
      </header>
      <nav className="grid gap-2 sm:grid-cols-3" aria-label="Edit student record steps">
        {steps.map((label, index) => <Button key={label} type="button" variant={step === index ? "default" : "outline"} onClick={() => setStep(index)}>{index < step ? <Check className="size-4" /> : null}{index + 1}. {label}</Button>)}
      </nav>
      <Card>
        <CardHeader><CardTitle>{steps[step]}</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          {step === 0 ? <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium sm:col-span-2">Official name<Input className="mt-1.5" minLength={2} maxLength={160} required value={values.fullName} onChange={set("fullName")} /></label>
            <label className="text-sm font-medium">Admission number<Input className="mt-1.5" maxLength={60} value={values.admissionNo} onChange={set("admissionNo")} /></label>
            <label className="text-sm font-medium">Current enrollment roll number<Input className="mt-1.5" maxLength={40} value={values.rollNo} onChange={set("rollNo")} /></label>
            <label className="text-sm font-medium">Date of birth<Input className="mt-1.5" type="date" max={new Date().toISOString().slice(0, 10)} value={values.dateOfBirth} onChange={set("dateOfBirth")} /></label>
            <label className="text-sm font-medium">Gender<select className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={values.gender} onChange={set("gender")}><option value="">Not recorded</option><option value="FEMALE">Female</option><option value="MALE">Male</option><option value="OTHER">Other</option><option value="NOT_DISCLOSED">Not disclosed</option></select></label>
            <Alert className="sm:col-span-2 border-amber-200 bg-amber-50"><ShieldAlert className="size-4" /><AlertDescription>Class and academic-year movements remain in Academic Structure so enrollment history is preserved.</AlertDescription></Alert>
          </div> : null}
          {step === 1 ? <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Student phone<Input className="mt-1.5" minLength={7} maxLength={30} value={values.phone} onChange={set("phone")} /></label>
            <div />
            <label className="text-sm font-medium">Guardian name<Input className="mt-1.5" minLength={2} maxLength={160} value={values.guardianName} onChange={set("guardianName")} /></label>
            <label className="text-sm font-medium">Guardian phone<Input className="mt-1.5" minLength={7} maxLength={30} value={values.guardianPhone} onChange={set("guardianPhone")} /></label>
          </div> : null}
          {step === 2 ? <div className="grid gap-3 sm:grid-cols-2">{[["Official name", values.fullName], ["Admission number", values.admissionNo], ["Roll number", values.rollNo], ["Student phone", values.phone], ["Guardian", values.guardianName], ["Guardian phone", values.guardianPhone]].map(([label, value]) => <div key={label} className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-medium">{value || "Not recorded"}</p></div>)}</div> : null}
          {mutation.isError ? <Alert variant="destructive"><AlertDescription>{mutation.error?.message || "The student record could not be updated."}</AlertDescription></Alert> : null}
        </CardContent>
      </Card>
      <footer className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 p-3 backdrop-blur"><div className="mx-auto flex max-w-4xl justify-between gap-3"><Button type="button" variant="outline" disabled={step === 0 || mutation.isPending} onClick={() => setStep((current) => current - 1)}><ArrowLeft className="size-4" /> Back</Button>{step < 2 ? <Button type="button" disabled={!values.fullName.trim()} onClick={() => setStep((current) => current + 1)}>Continue <ArrowRight className="size-4" /></Button> : <Button type="button" disabled={mutation.isPending || !values.fullName.trim()} onClick={() => mutation.mutate()}>{mutation.isPending ? "Saving..." : "Save audited changes"}<Save className="size-4" /></Button>}</div></footer>
    </div>
  );
}
