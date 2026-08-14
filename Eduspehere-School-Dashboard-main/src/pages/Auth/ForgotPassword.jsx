import { useState } from "react";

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
import { Link } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import PasswordStrengthBar from "@/components/custom/utils/PasswordStrengthBar";
import { routes } from "@/utils/app.constants";
import { Separator } from "@/components/ui/separator";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { useResetPassword } from "./hooks/useLogin";

const ForgotPassword = () => {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const { resetPasswordForm, onSubmit, isResetPasswordPending } =
    useResetPassword();

  return (
    <main className="container relative z-10 flex items-center justify-center h-screen mx-auto px-6 py-4">
      <Card className="w-full max-w-lg p-0">
        <CardHeader>
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            <CardTitle className="text-2xl font-bold">Reset Password</CardTitle>
          </div>
          <CardDescription>
            Please enter your new password. Make sure it&apos;s at least 8 characters
            long and includes a mix of letters, numbers, and symbols.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...resetPasswordForm}>
            <form
              onSubmit={resetPasswordForm.handleSubmit(onSubmit)}
              className="space-y-2 w-full"
            >
              <FormField
                control={resetPasswordForm.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New Password</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          placeholder="Enter your new password"
                          type={isPasswordVisible ? "text" : "password"}
                          {...field}
                        />
                        <button
                          type="button"
                          aria-label={isPasswordVisible ? "Hide password" : "Show password"}
                          className="absolute transform -translate-y-1/2 right-2 top-1/2"
                          onClick={() =>
                            setIsPasswordVisible(!isPasswordVisible)
                          }
                        >
                          {isPasswordVisible ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </FormControl>

                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={resetPasswordForm.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm Password</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          placeholder="Confirm your new password"
                          type={isPasswordVisible ? "text" : "password"}
                          {...field}
                        />
                        <button
                          type="button"
                          aria-label={isPasswordVisible ? "Hide password" : "Show password"}
                          className="absolute transform -translate-y-1/2 right-2 top-1/2"
                          onClick={() =>
                            setIsPasswordVisible(!isPasswordVisible)
                          }
                        >
                          {isPasswordVisible ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </FormControl>
                    <FormDescription>Ex: Ankit@2025</FormDescription>

                    <FormMessage />
                  </FormItem>
                )}
              />
              <PasswordStrengthBar
                password={resetPasswordForm.watch("confirmPassword")}
              />
              <Button
                type="submit"
                className="w-full"
                disabled={
                  isResetPasswordPending ||
                  resetPasswordForm.watch("confirmPassword") !==
                    resetPasswordForm.watch("password")
                }
              >
                {isResetPasswordPending ? (
                  <LoadingSpinner spinnerColor="text-white" />
                ) : (
                  "Submit"
                )}
              </Button>
            </form>
          </Form>

          <Separator className="my-4" />

          <div className="flex items-center gap-2 justify-center">
            Remember Password?{" "}
            <Link
              className="text-primary hover:underline"
              to={routes.CORE.path}
            >
              Login
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
};

export default ForgotPassword;
