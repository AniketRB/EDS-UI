import { getOwnStudentProfile, updateOwnStudentProfile } from "@/api/student-profile.api";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  buildOwnStudentProfileEditBody,
  ownStudentProfileEditSchema,
} from "@/schemas/student-profile.schemas";
import { QUERY_KEYS } from "@/utils/api.constants";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, GraduationCap, Save } from "lucide-react";
import PropTypes from "prop-types";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";

const steps = [
  { id: "school", label: "School record" },
  { id: "personal", label: "Personal" },
  { id: "guardian", label: "Guardian" },
  { id: "about", label: "About me" },
  { id: "review", label: "Review" },
];

const defaults = (profile = {}) => ({
  phone: profile.phone || "",
  gender: profile.gender || "",
  dateOfBirth: profile.dateOfBirth ? profile.dateOfBirth.slice(0, 10) : "",
  guardianName: profile.guardianName || "",
  guardianPhone: profile.guardianPhone || "",
  aspiration: profile.aspiration || "",
  interestsText: (profile.interests || []).join(", "),
});

const FieldError = ({ children }) =>
  children ? <p className="mt-1 text-xs text-red-700">{children}</p> : null;

FieldError.propTypes = {
  children: PropTypes.node,
};

export default function StudentProfileSetupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const query = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.STUDENT_PROFILE, "me", 1],
    queryFn: () => getOwnStudentProfile({ activityLimit: 1 }),
    staleTime: 60 * 1000,
  });
  const form = useForm({
    resolver: zodResolver(ownStudentProfileEditSchema),
    defaultValues: defaults(),
  });

  useEffect(() => {
    if (query.data?.profile) form.reset(defaults(query.data.profile));
  }, [form, query.data]);

  const values = form.watch();
  const completedSections = useMemo(
    () => [
      true,
      Boolean(values.phone || values.gender || values.dateOfBirth),
      Boolean(values.guardianName || values.guardianPhone),
      Boolean(values.aspiration || values.interestsText),
    ],
    [values],
  );
  const progress = Math.round(
    (completedSections.filter(Boolean).length / completedSections.length) * 100,
  );
  const mutation = useMutation({
    mutationFn: (formValues) =>
      updateOwnStudentProfile(buildOwnStudentProfileEditBody(formValues)),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: [QUERY_KEYS.SCHOOL.STUDENT_PROFILE],
      }),
  });

  const next = form.handleSubmit(async (formValues) => {
    if (step > 0 && step < 4) await mutation.mutateAsync(formValues);
    setStep((current) => Math.min(4, current + 1));
  });

  if (query.isLoading) {
    return <main className="grid min-h-72 place-items-center"><LoadingSpinner /></main>;
  }
  if (query.isError) {
    return <main className="p-6 text-center text-red-700">Your profile setup could not be loaded.</main>;
  }

  const profile = query.data.profile;
  const enrollment = query.data.enrollment;

  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 pb-28 sm:p-6 sm:pb-28">
      <header className="rounded-2xl border bg-card p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-primary">Profile setup</p>
            <h1 className="mt-1 text-2xl font-semibold">Complete your EduSphere profile</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Your school controls official identity and enrollment. You control the personal details below, and every saved change remains traceable.
            </p>
          </div>
          <div className="min-w-36 text-right">
            <p className="text-2xl font-semibold">{progress}%</p>
            <p className="text-xs text-muted-foreground">setup progress</p>
          </div>
        </div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
        </div>
      </header>

      <nav className="grid gap-2 sm:grid-cols-5" aria-label="Profile setup steps">
        {steps.map((item, index) => (
          <Button key={item.id} type="button" variant={step === index ? "default" : "outline"} className="justify-start" onClick={() => setStep(index)}>
            {index < 4 && completedSections[index] ? <Check className="size-4" /> : <span className="grid size-4 place-items-center text-xs">{index + 1}</span>}
            {item.label}
          </Button>
        ))}
      </nav>

      <Card>
        <CardContent className="p-5 sm:p-7">
          {step === 0 ? (
            <section className="space-y-5">
              <div><h2 className="text-xl font-semibold">School information</h2><p className="mt-1 text-sm text-muted-foreground">Read-only official data. Ask your school office to correct anything inaccurate.</p></div>
              <div className="grid gap-4 sm:grid-cols-2">
                {[["Student name", profile.fullName], ["Admission number", profile.admissionNo], ["Class and section", enrollment?.classSection?.displayName], ["Academic year", enrollment?.academicYear?.name], ["Roll number", enrollment?.rollNo]].map(([label, value]) => <div key={label} className="rounded-xl border bg-muted/30 p-4"><p className="text-xs font-medium text-muted-foreground">{label}</p><p className="mt-1 font-medium">{value || "Not recorded"}</p></div>)}
              </div>
              <p className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><GraduationCap className="size-5 shrink-0" /> Official fields cannot be changed from the student portal.</p>
            </section>
          ) : null}

          {step === 1 ? (
            <section className="space-y-5">
              <div><h2 className="text-xl font-semibold">Personal information</h2><p className="mt-1 text-sm text-muted-foreground">These details are optional and can be updated later.</p></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium">Phone<Input className="mt-1.5" autoComplete="tel" {...form.register("phone")} /><FieldError>{form.formState.errors.phone?.message}</FieldError></label>
                <label className="text-sm font-medium">Date of birth<Input className="mt-1.5" type="date" max={new Date().toISOString().slice(0, 10)} {...form.register("dateOfBirth")} /><FieldError>{form.formState.errors.dateOfBirth?.message}</FieldError></label>
                <label className="text-sm font-medium sm:col-span-2">Gender<select className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...form.register("gender")}><option value="">Prefer not to add this</option><option value="FEMALE">Female</option><option value="MALE">Male</option><option value="OTHER">Other</option><option value="NOT_DISCLOSED">Prefer not to disclose</option></select><FieldError>{form.formState.errors.gender?.message}</FieldError></label>
              </div>
            </section>
          ) : null}

          {step === 2 ? (
            <section className="space-y-5">
              <div><h2 className="text-xl font-semibold">Guardian contact</h2><p className="mt-1 text-sm text-muted-foreground">Add a guardian contact if your school has asked you to. Authorized class staff and administrators can view it.</p></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium">Guardian name<Input className="mt-1.5" {...form.register("guardianName")} /><FieldError>{form.formState.errors.guardianName?.message}</FieldError></label>
                <label className="text-sm font-medium">Guardian phone<Input className="mt-1.5" autoComplete="tel" {...form.register("guardianPhone")} /><FieldError>{form.formState.errors.guardianPhone?.message}</FieldError></label>
              </div>
            </section>
          ) : null}

          {step === 3 ? (
            <section className="space-y-5">
              <div><h2 className="text-xl font-semibold">About me</h2><p className="mt-1 text-sm text-muted-foreground">Share what you hope to do and the topics you enjoy.</p></div>
              <label className="block text-sm font-medium">Aspiration<textarea className="mt-1.5 min-h-32 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" maxLength={500} {...form.register("aspiration")} /><FieldError>{form.formState.errors.aspiration?.message}</FieldError></label>
              <label className="block text-sm font-medium">Interests<Input className="mt-1.5" placeholder="Robotics, music, athletics" {...form.register("interestsText")} /><p className="mt-1 text-xs text-muted-foreground">Separate up to 12 interests with commas.</p><FieldError>{form.formState.errors.interestsText?.message}</FieldError></label>
            </section>
          ) : null}

          {step === 4 ? (
            <section className="space-y-5">
              <div><h2 className="text-xl font-semibold">Review and finish</h2><p className="mt-1 text-sm text-muted-foreground">Saving does not change your school-owned name, admission, roll, or enrollment records.</p></div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[["Phone", values.phone], ["Date of birth", values.dateOfBirth], ["Guardian", values.guardianName], ["Guardian phone", values.guardianPhone], ["Aspiration", values.aspiration], ["Interests", values.interestsText]].map(([label, value]) => <div key={label} className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-sm font-medium">{value || "Skipped"}</p></div>)}
              </div>
            </section>
          ) : null}

          {mutation.isError ? <p className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">{mutation.error?.message || "Your changes could not be saved."}</p> : null}
        </CardContent>
      </Card>

      <footer className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 p-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <Button type="button" variant="outline" disabled={step === 0 || mutation.isPending} onClick={() => setStep((current) => Math.max(0, current - 1))}><ArrowLeft className="size-4" /> Back</Button>
          <div className="flex gap-2">
            <Button asChild type="button" variant="ghost"><Link to="/dashboard/home">Finish later</Link></Button>
            {step < 4 ? <Button type="button" disabled={mutation.isPending} onClick={next}>{mutation.isPending ? "Saving..." : "Save and continue"}<ArrowRight className="size-4" /></Button> : <Button type="button" disabled={mutation.isPending} onClick={form.handleSubmit(async (formValues) => { await mutation.mutateAsync(formValues); navigate("/dashboard/profile", { replace: true }); })}>{mutation.isPending ? "Saving..." : "Save and view profile"}<Save className="size-4" /></Button>}
          </div>
        </div>
      </footer>
    </main>
  );
}
