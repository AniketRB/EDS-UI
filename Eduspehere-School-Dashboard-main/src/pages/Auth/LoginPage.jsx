import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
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
import { useLogin } from "@/pages/Auth/hooks/useLogin";
import { CheckCircle2, Eye, EyeOff, Lock, ShieldAlert } from "lucide-react";
import { useState } from "react";
import PasswordRecoveryDialog from "./components/PasswordRecoveryDialog";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useSearchParams } from "react-router-dom";

export default function LoginForm() {
  const { adminLoginForm, onSubmit, isSignInPending } = useLogin();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [searchParams] = useSearchParams();
  const passwordChanged = searchParams.get("passwordChanged") === "1";
  const sessionInvalid = searchParams.get("sessionInvalid") === "1";

  return (
    <main className="container relative z-10 mx-auto flex min-h-screen items-center justify-center px-4 py-8 sm:px-6">
      <div className="w-full max-w-md">
        {/* Logo Area */}
        <div className="mb-4 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-xl bg-primary text-white mb-2">
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="font-serif text-3xl font-semibold text-gray-900">
            Staff sign in
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Use your school-issued email and password.
          </p>
        </div>
        {/* Card */}
        <div className="rounded-2xl bg-white p-5 shadow-lg ring-1 ring-gray-200 sm:p-8">
          {passwordChanged ? (
            <Alert className="mb-4 border-emerald-200 bg-emerald-50 text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              <AlertTitle>Password changed</AlertTitle>
              <AlertDescription>
                Your previous session could not be renewed. Sign in with your new
                password.
              </AlertDescription>
            </Alert>
          ) : null}
          {sessionInvalid ? (
            <Alert variant="destructive" className="mb-4">
              <ShieldAlert className="h-4 w-4" />
              <AlertTitle>School session ended</AlertTitle>
              <AlertDescription>
                EduSphere could not verify the same user, staff kind, and school
                tenant. Sign in again to continue safely.
              </AlertDescription>
            </Alert>
          ) : null}
          <Form {...adminLoginForm}>
            <form
              onSubmit={adminLoginForm.handleSubmit(onSubmit)}
              className="space-y-3 max-w-full mx-auto"
            >
              <FormField
                control={adminLoginForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="email@example.com"
                        type="email"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={adminLoginForm.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl className="relative">
                      <div className="relative">
                        <Input
                          placeholder="********"
                          type={passwordVisible ? "text" : "password"}
                          autoComplete="current-password"
                          {...field}
                        />
                        <button
                          type="button"
                          onClick={() => setPasswordVisible(!passwordVisible)}
                          className="absolute top-1/2 right-2 transform -translate-y-1/2"
                          aria-label={passwordVisible ? "Hide password" : "Show password"}
                          aria-pressed={passwordVisible}
                        >
                          {passwordVisible ? (
                            <EyeOff className="h-4 w-4 text-gray-400" />
                          ) : (
                            <Eye className="h-4 w-4 text-gray-400" />
                          )}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {/* Forgot Password */}
              <div className="flex justify-end">
                <PasswordRecoveryDialog>
                  <span className="text-sm text-gray-500 cursor-pointer">
                    Forgot Password?
                  </span>
                </PasswordRecoveryDialog>
              </div>
              <Separator className="my-4" />
              <Button
                type="submit"
                className="w-full"
                disabled={isSignInPending}
              >
                {isSignInPending ? "Signing in..." : "Sign in"}
                {isSignInPending && (
                  <LoadingSpinner spinnerColor="text-white" />
                )}
              </Button>
            </form>
          </Form>
        </div>
      </div>
    </main>
  );
}
