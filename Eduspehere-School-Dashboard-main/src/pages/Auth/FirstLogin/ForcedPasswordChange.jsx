/* eslint-disable react/prop-types */
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useLogout } from "@/pages/Auth/hooks/useLogin";
import { AlertCircle, KeyRound, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { useForm } from "react-hook-form";
import PasswordField from "./components/PasswordField";
import PasswordRequirements from "./components/PasswordRequirements";
import { useForcedPasswordChange } from "./hooks/useForcedPasswordChange";
import { forcedPasswordChangeSchema } from "./schemas/forcedPasswordChange.schemas";

const defaults = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

const ForcedPasswordChange = ({ user }) => {
  const form = useForm({
    resolver: zodResolver(forcedPasswordChangeSchema),
    defaultValues: defaults,
  });
  const { submitPasswordChange, isSubmitting, requestError } =
    useForcedPasswordChange({ form, user });
  const { logutAdmin, isLogoutPending } = useLogout();
  const isBusy = isSubmitting || isLogoutPending;

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4 sm:p-6">
      <Card className="w-full max-w-2xl shadow-lg">
        <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <CardTitle>
              <h1 className="text-2xl">Replace your temporary password</h1>
            </CardTitle>
            <CardDescription>
              {user.email
                ? `Signed in as ${user.email}. `
                : ""}
              You must secure this invited staff account before entering EduSphere.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={logutAdmin}
            disabled={isBusy}
          >
            {isLogoutPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            Log out
          </Button>
        </CardHeader>
        <CardContent className="space-y-5">
          <Alert className="bg-muted/30">
            <ShieldCheck className="h-4 w-4" />
            <AlertTitle>Dashboard access is temporarily locked</AlertTitle>
            <AlertDescription>
              Only password change and logout are available until the refreshed
              session confirms that this requirement is complete.
            </AlertDescription>
          </Alert>

          {requestError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Password change failed</AlertTitle>
              <AlertDescription>{requestError}</AlertDescription>
            </Alert>
          ) : null}

          <PasswordRequirements />

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(submitPasswordChange)}
              className="space-y-4"
              noValidate
            >
              <FormField
                control={form.control}
                name="currentPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Temporary password</FormLabel>
                    <FormControl>
                      <PasswordField
                        label="temporary password"
                        autoComplete="current-password"
                        disabled={isBusy}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Enter the temporary password delivered with your invitation.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="newPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New password</FormLabel>
                      <FormControl>
                        <PasswordField
                          label="new password"
                          autoComplete="new-password"
                          disabled={isBusy}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm new password</FormLabel>
                      <FormControl>
                        <PasswordField
                          label="password confirmation"
                          autoComplete="new-password"
                          disabled={isBusy}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="flex justify-end border-t pt-4">
                <Button type="submit" className="gap-2" disabled={isBusy}>
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  {isSubmitting ? "Securing account..." : "Change password and continue"}
                </Button>
              </div>
            </form>
          </Form>
          <p className="text-center text-xs text-muted-foreground">
            Password values are sent only to the credential endpoint and are never
            saved in browser storage.
          </p>
        </CardContent>
      </Card>
    </main>
  );
};

export default ForcedPasswordChange;
