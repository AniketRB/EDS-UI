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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Send } from "lucide-react";
import { useForm } from "react-hook-form";
import { inviteSchoolUserSchema } from "../schemas/schoolUsers.schemas";
import { schoolUserKindLabels } from "../utils/schoolUsers.utils";

const InviteSchoolUserForm = ({ onInvite, isSubmitting }) => {
  const form = useForm({
    resolver: zodResolver(inviteSchoolUserSchema),
    defaultValues: {
      fullName: "",
      email: "",
      kind: "",
    },
  });

  const submitInvitation = async (values) => {
    try {
      await onInvite({
        user: {
          fullName: values.fullName.trim(),
          email: values.email.trim().toLowerCase(),
          kind: values.kind,
        },
      });
      form.reset();
    } catch {
      // The dialog renders the API error and preserves the entered values.
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submitInvitation)} className="space-y-4">
        <FormField
          control={form.control}
          name="fullName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Full name</FormLabel>
              <FormControl>
                <Input
                  autoFocus
                  autoComplete="name"
                  placeholder="Example: Ananya Sharma"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="name@school.example"
                  disabled={isSubmitting}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                EduSphere generates a temporary credential and sends it through
                the secure email queue. Passwords are never shown here.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="kind"
          render={({ field }) => (
            <FormItem>
              <FormLabel>User type</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={isSubmitting}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a user type" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {Object.entries(schoolUserKindLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end pt-1">
          <Button type="submit" disabled={isSubmitting} className="gap-2">
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {isSubmitting ? "Inviting..." : "Invite user"}
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default InviteSchoolUserForm;
