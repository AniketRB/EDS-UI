/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { ArrowRightLeft, Info, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { CanonicalUserField } from "../components/RelationshipFormFields";
import RelationshipMutationStatus from "../components/RelationshipMutationStatus";
import {
  academicRelationshipResources,
  useCreateTenantAcademicRelationship,
} from "../hooks/useAcademicRelationships";
import { tenantEnrollmentMovementFormSchema } from "../schemas/academicRelationships.schemas";
import { buildTenantEnrollmentMovementPayload } from "../utils/academicRelationships.utils";

const defaults = { studentUserId: "", rollNo: "", joinedOn: "" };

const EnrollmentMovementForm = ({ classSectionId, students, manualUsers, usersLoading, onSaved }) => {
  const form = useForm({ resolver: zodResolver(tenantEnrollmentMovementFormSchema), defaultValues: defaults });
  const mutation = useCreateTenantAcademicRelationship(
    academicRelationshipResources.enrollmentMovements,
    classSectionId
  );
  const submit = async (values) => {
    try {
      await mutation.mutateAsync(buildTenantEnrollmentMovementPayload(values, classSectionId));
      form.reset(defaults);
      onSaved("Student moved to the selected class with history preserved.");
    } catch {
      // Preserve movement inputs after a backend conflict or ownership rejection.
    }
  };
  const disabled = mutation.isPending || usersLoading || (!manualUsers && !students.length);
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4" noValidate>
      <Alert className="bg-muted/30"><Info className="h-4 w-4" /><AlertTitle>Before moving this student</AlertTitle><AlertDescription>The selected class will become the student&apos;s new class. The move must be to a different academic year, and space must be available.</AlertDescription></Alert>
        <CanonicalUserField form={form} name="studentUserId" label="Student" users={students} manual={manualUsers} disabled={disabled} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField control={form.control} name="joinedOn" render={({ field }) => <FormItem><FormLabel>Target join date</FormLabel><FormControl><Input {...field} value={field.value ?? ""} type="date" disabled={disabled} /></FormControl><FormMessage /></FormItem>} />
          <FormField control={form.control} name="rollNo" render={({ field }) => <FormItem><FormLabel>New roll number</FormLabel><FormControl><Input {...field} value={field.value ?? ""} maxLength={40} disabled={disabled} /></FormControl><FormMessage /></FormItem>} />
        </div>
        <RelationshipMutationStatus mutation={mutation} />
        <div className="flex justify-end"><Button type="submit" size="sm" className="gap-2" disabled={disabled}>{mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRightLeft className="h-4 w-4" />}{mutation.isPending ? "Moving..." : "Move student"}</Button></div>
      </form>
    </Form>
  );
};

export default EnrollmentMovementForm;
