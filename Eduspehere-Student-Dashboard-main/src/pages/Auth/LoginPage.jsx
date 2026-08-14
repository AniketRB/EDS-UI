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
import { useLogin } from "@/hooks/auth/useLogin";
import { Eye, EyeOff, Lock } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router-dom";

export default function LoginForm() {
  const { adminLoginForm, onSubmit, isSignInPending } = useLogin();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const location = useLocation();
  const routeError = location.state?.authError;
  const formError = adminLoginForm.formState.errors.root?.server?.message;
  const authError = formError || routeError;

  return (
    <div className="student-canvas min-h-screen z-10 relative overflow-hidden">
      <div className="absolute -left-20 top-24 size-64 rounded-full bg-amber-300/25 blur-3xl" aria-hidden="true" />
      <div className="absolute -right-16 bottom-16 size-72 rounded-full bg-emerald-300/20 blur-3xl" aria-hidden="true" />
      <main className="container flex items-center justify-center min-h-screen mx-auto px-4 py-24">
        <div className="w-full max-w-md">
          <div className="mb-4 text-center">
            <div className="mb-3 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-[#58314f] text-white shadow-lg shadow-[#58314f]/15">
              <Lock className="w-8 h-8" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-semibold text-gray-900">
              Student sign in
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Use the username and password provided by your school.
            </p>
          </div>

          <div className="rounded-2xl bg-[#fffaf4] p-8 shadow-xl shadow-[#4a3543]/10 ring-1 ring-[#dfd0c4]">
            {authError && (
              <div
                role="alert"
                aria-live="assertive"
                className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {authError}
              </div>
            )}

            <Form {...adminLoginForm}>
              <form
                onSubmit={adminLoginForm.handleSubmit(onSubmit)}
                className="space-y-4 max-w-full mx-auto"
                noValidate
              >
                <FormField
                  control={adminLoginForm.control}
                  name="identifier"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="RKV-KITE-4827"
                          type="text"
                          autoComplete="username"
                          autoCapitalize="none"
                          spellCheck={false}
                          disabled={isSignInPending}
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
                      <div className="relative">
                        <FormControl>
                          <Input
                            id="student-password"
                            placeholder="Enter your password"
                            type={passwordVisible ? "text" : "password"}
                            autoComplete="current-password"
                            disabled={isSignInPending}
                            className="pr-10"
                            {...field}
                          />
                        </FormControl>
                        <button
                          type="button"
                          onClick={() =>
                            setPasswordVisible((visible) => !visible)
                          }
                          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          aria-label={
                            passwordVisible ? "Hide password" : "Show password"
                          }
                          aria-pressed={passwordVisible}
                          aria-controls="student-password"
                          disabled={isSignInPending}
                        >
                          {passwordVisible ? (
                            <EyeOff
                              className="h-4 w-4 text-gray-500"
                              aria-hidden="true"
                            />
                          ) : (
                            <Eye
                              className="h-4 w-4 text-gray-500"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  className="w-full"
                  disabled={isSignInPending}
                  aria-busy={isSignInPending}
                >
                  {isSignInPending ? "Signing in..." : "Sign in"}
                  {isSignInPending && (
                    <LoadingSpinner spinnerColor="text-white" />
                  )}
                </Button>
              </form>
            </Form>

            <div className="mt-5 space-y-2 text-center text-sm text-gray-600">
              <p>Accounts and usernames are issued privately by your school.</p>
              <a href="/forgot-password" className="font-medium text-primary hover:underline">
                Forgot your password?
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
