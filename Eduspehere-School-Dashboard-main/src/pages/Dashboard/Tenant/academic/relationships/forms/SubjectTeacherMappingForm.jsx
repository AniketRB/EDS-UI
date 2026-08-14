/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Loader2, UserRoundPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { CanonicalUserField, DateWindowFields } from "../components/RelationshipFormFields";
import RelationshipMutationStatus from "../components/RelationshipMutationStatus";
import {
  academicRelationshipResources,
  useCreateTenantAcademicRelationship,
} from "../hooks/useAcademicRelationships";
import { tenantSubjectTeacherMappingFormSchema } from "../schemas/academicRelationships.schemas";
import { buildTenantSubjectTeacherMappingPayload } from "../utils/academicRelationships.utils";

const defaults = {
  teacherUserId: "",
  classSubjectId: "",
  isPrimary: false,
  startsOn: "",
  endsOn: "",
};

const SubjectTeacherMappingForm = ({ classSectionId, classSubjects, teachers, manualUsers, usersLoading, onSaved }) => {
  const form = useForm({ resolver: zodResolver(tenantSubjectTeacherMappingFormSchema), defaultValues: defaults });
  const mutation = useCreateTenantAcademicRelationship(
    academicRelationshipResources.subjectTeacherMappings,
    classSectionId
  );
  const submit = async (values) => {
    try {
      await mutation.mutateAsync(buildTenantSubjectTeacherMappingPayload(values));
      form.reset(defaults);
      onSaved("Subject teacher mapping created.");
    } catch {
      // Preserve the relationship form after a backend rejection.
    }
  };
  const disabled = mutation.isPending || usersLoading || !classSubjects.length || (!manualUsers && !teachers.length);
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4" noValidate>
        <CanonicalUserField form={form} name="teacherUserId" label="Teacher" users={teachers} manual={manualUsers} disabled={disabled} />
        <FormField
          control={form.control}
          name="classSubjectId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Class subject</FormLabel>
              <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
                <FormControl><SelectTrigger><SelectValue placeholder="Select class subject" /></SelectTrigger></FormControl>
                <SelectContent>
                  {classSubjects.map((item) => (
                    <SelectItem key={item.id} value={item.id}>{item.subject.name}{item.subject.code ? ` · ${item.subject.code}` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="isPrimary"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between rounded-lg border p-3">
              <div><FormLabel>Primary subject teacher</FormLabel><FormDescription>Only one primary mapping is permitted per class subject.</FormDescription></div>
              <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} disabled={disabled} /></FormControl>
            </FormItem>
          )}
        />
        <DateWindowFields form={form} disabled={disabled} />
        <RelationshipMutationStatus mutation={mutation} />
        <div className="flex justify-end"><Button type="submit" size="sm" className="gap-2" disabled={disabled}>{mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserRoundPlus className="h-4 w-4" />}{mutation.isPending ? "Mapping..." : "Map teacher"}</Button></div>
      </form>
    </Form>
  );
};

export default SubjectTeacherMappingForm;
