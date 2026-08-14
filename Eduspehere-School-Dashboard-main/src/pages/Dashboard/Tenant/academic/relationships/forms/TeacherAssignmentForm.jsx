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
import { Loader2, UserRoundPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import { CanonicalUserField, DateWindowFields } from "../components/RelationshipFormFields";
import RelationshipMutationStatus from "../components/RelationshipMutationStatus";
import {
  academicRelationshipResources,
  useCreateTenantAcademicRelationship,
} from "../hooks/useAcademicRelationships";
import {
  teacherAssignmentRoles,
  tenantTeacherAssignmentFormSchema,
} from "../schemas/academicRelationships.schemas";
import {
  buildTenantTeacherAssignmentPayload,
  formatTeacherRole,
} from "../utils/academicRelationships.utils";

const defaults = {
  teacherUserId: "",
  role: "CLASS_TEACHER",
  startsOn: "",
  endsOn: "",
};

const TeacherAssignmentForm = ({ classSectionId, teachers, manualUsers, usersLoading, onSaved }) => {
  const form = useForm({ resolver: zodResolver(tenantTeacherAssignmentFormSchema), defaultValues: defaults });
  const mutation = useCreateTenantAcademicRelationship(
    academicRelationshipResources.teacherAssignments,
    classSectionId
  );
  const submit = async (values) => {
    try {
      await mutation.mutateAsync(buildTenantTeacherAssignmentPayload(values, classSectionId));
      form.reset(defaults);
      onSaved("Teacher assignment created.");
    } catch {
      // Preserve the selected canonical records after a backend rejection.
    }
  };
  const disabled = mutation.isPending || usersLoading || (!manualUsers && !teachers.length);
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4" noValidate>
        <CanonicalUserField form={form} name="teacherUserId" label="Teacher" users={teachers} manual={manualUsers} disabled={disabled} />
        <FormField
          control={form.control}
          name="role"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Assignment role</FormLabel>
              <Select value={field.value} onValueChange={field.onChange} disabled={disabled}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  {teacherAssignmentRoles.map((role) => <SelectItem key={role} value={role}>{formatTeacherRole(role)}</SelectItem>)}
                </SelectContent>
              </Select>
              <FormDescription>
                A class teacher is automatically primary; every other assignment role is non-primary.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <DateWindowFields form={form} disabled={disabled} />
        <RelationshipMutationStatus mutation={mutation} />
        <div className="flex justify-end">
          <Button type="submit" size="sm" className="gap-2" disabled={disabled}>
            {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserRoundPlus className="h-4 w-4" />}
            {mutation.isPending ? "Assigning..." : "Assign teacher"}
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default TeacherAssignmentForm;
