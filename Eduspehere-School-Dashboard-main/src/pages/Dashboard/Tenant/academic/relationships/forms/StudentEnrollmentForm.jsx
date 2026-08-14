/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Loader2, UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { CanonicalUserField } from "../components/RelationshipFormFields";
import RelationshipMutationStatus from "../components/RelationshipMutationStatus";
import {
  academicRelationshipResources,
  useCreateTenantAcademicRelationship,
} from "../hooks/useAcademicRelationships";
import { tenantEnrollmentFormSchema } from "../schemas/academicRelationships.schemas";
import { buildTenantEnrollmentPayload } from "../utils/academicRelationships.utils";

const defaults = { studentUserId: "", rollNo: "", joinedOn: "" };

const StudentEnrollmentForm = ({ classSectionId, students, manualUsers, usersLoading, onSaved }) => {
  const form = useForm({ resolver: zodResolver(tenantEnrollmentFormSchema), defaultValues: defaults });
  const mutation = useCreateTenantAcademicRelationship(
    academicRelationshipResources.enrollments,
    classSectionId
  );
  const submit = async (values) => {
    try {
      await mutation.mutateAsync(buildTenantEnrollmentPayload(values, classSectionId));
      form.reset(defaults);
      onSaved("Student enrolled in the selected class.");
    } catch {
      // Preserve canonical student and roster input after a backend rejection.
    }
  };
  const disabled = mutation.isPending || usersLoading || (!manualUsers && !students.length);
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4" noValidate>
        <CanonicalUserField form={form} name="studentUserId" label="Student" users={students} manual={manualUsers} disabled={disabled} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField control={form.control} name="rollNo" render={({ field }) => <FormItem><FormLabel>Roll number</FormLabel><FormControl><Input {...field} value={field.value ?? ""} maxLength={40} disabled={disabled} /></FormControl><FormMessage /></FormItem>} />
          <FormField control={form.control} name="joinedOn" render={({ field }) => <FormItem><FormLabel>Joined on</FormLabel><FormControl><Input {...field} value={field.value ?? ""} type="date" disabled={disabled} /></FormControl><FormMessage /></FormItem>} />
        </div>
        <RelationshipMutationStatus mutation={mutation} />
        <div className="flex justify-end"><Button type="submit" size="sm" className="gap-2" disabled={disabled}>{mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}{mutation.isPending ? "Enrolling..." : "Enroll student"}</Button></div>
      </form>
    </Form>
  );
};

export default StudentEnrollmentForm;
