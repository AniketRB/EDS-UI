import { handlePostRequest } from "@/api/common.api";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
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
import { plainAxios } from "@/core/axios";
import { useLogout } from "@/hooks/auth/useLogin";
import {
  forcedPasswordChangeFormSchema,
  toChangePasswordRequest,
} from "@/schemas/auth.schemas";
import {
  clearAuthSession,
  setAuthSession,
} from "@/store/slices/auth.slice";
import { API_ENDPOINTS } from "@/utils/api.constants";
import {
  isStudentSession,
  normalizeAuthResponse,
  requiresPasswordChange,
} from "@/utils/auth-session";
import { routes } from "@/utils/nav.constant";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import PropTypes from "prop-types";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const sessionRecoveryError = () => {
  const error = new Error(
    "Password changed, but the session could not be refreshed. Sign in with your new password."
  );
  error.passwordChanged = true;
  return error;
};

const PasswordInput = ({ disabled, autoComplete, field, label }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        disabled={disabled}
        className="pr-11"
        {...field}
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-md text-gray-500 hover:text-gray-900"
        aria-label={`${visible ? "Hide" : "Show"} ${label}`}
        aria-pressed={visible}
        disabled={disabled}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
      </button>
    </div>
  );
};

PasswordInput.propTypes = {
  disabled: PropTypes.bool,
  autoComplete: PropTypes.string.isRequired,
  field: PropTypes.object.isRequired,
  label: PropTypes.string.isRequired,
};

const ForcedPasswordChangeForm = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { logoutStudent, isLogoutPending } = useLogout();
  const [isPending, setIsPending] = useState(false);
  const form = useForm({
    resolver: zodResolver(forcedPasswordChangeFormSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
    shouldUnregister: true,
  });

  const onSubmit = async ({ currentPassword, newPassword }) => {
    form.clearErrors("root.server");
    setIsPending(true);
    let passwordChanged = false;

    try {
      const response = await handlePostRequest(
        API_ENDPOINTS.AUTH.CHANGE_PASSWORD,
        toChangePasswordRequest({ currentPassword, newPassword })
      );

      if (response?.data?.passwordChanged !== true) {
        throw new Error("Password change was not confirmed by the server");
      }
      passwordChanged = true;

      const refreshResponse = await plainAxios.post(
        API_ENDPOINTS.AUTH.REFRESH_TOKEN,
        {}
      );
      const session = normalizeAuthResponse(refreshResponse.data);

      if (!isStudentSession(session) || requiresPasswordChange(session)) {
        throw new Error("The refreshed student session is not ready");
      }

      form.reset();
      queryClient.clear();
      dispatch(setAuthSession(session));
      toast.success("Password changed successfully");
      navigate("/dashboard/setup/recovery", { replace: true });
    } catch (caughtError) {
      const error = passwordChanged ? sessionRecoveryError() : caughtError;
      const message = getErrorMessage(error, "Unable to change password");

      if (error?.passwordChanged) {
        form.reset();
        queryClient.clear();
        dispatch(clearAuthSession());
        navigate(routes.AUTH.LOGIN, {
          replace: true,
          state: { authError: message },
        });
        return;
      }

      form.setValue("currentPassword", "");
      form.setError("root.server", { message });
    } finally {
      setIsPending(false);
    }
  };

  const formError = form.formState.errors.root?.server?.message;

  return (
    <main className="min-h-screen bg-gray-50 flex items-center justify-center px-4 py-12">
      <section
        aria-labelledby="password-change-title"
        className="w-full max-w-lg rounded-xl border border-amber-200 bg-white p-8 shadow-sm"
      >
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <KeyRound aria-hidden="true" />
          </div>
          <h1
            id="password-change-title"
            className="text-xl font-semibold text-gray-900"
          >
            Change your temporary password
          </h1>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            You must create a private password before opening student data.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {formError}
          </div>
        )}

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="mt-6 space-y-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="currentPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Temporary password</FormLabel>
                  <FormControl>
                    <PasswordInput field={field} label="temporary password" autoComplete="current-password" disabled={isPending} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>New password</FormLabel>
                  <FormControl>
                    <PasswordInput field={field} label="new password" autoComplete="new-password" disabled={isPending} />
                  </FormControl>
                  <FormDescription>
                    Use at least 8 characters. Choose something private that you
                    can remember without writing it on your credential slip.
                  </FormDescription>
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
                    <PasswordInput field={field} label="password confirmation" autoComplete="new-password" disabled={isPending} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button
              type="submit"
              className="w-full"
              disabled={isPending || isLogoutPending}
              aria-busy={isPending}
            >
              {isPending ? (
                <>
                  <LoadingSpinner spinnerColor="text-white" />
                  Changing password...
                </>
              ) : (
                "Change password and continue"
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={logoutStudent}
              disabled={isPending || isLogoutPending}
            >
              {isLogoutPending ? "Signing out..." : "Sign out"}
            </Button>
          </form>
        </Form>
      </section>
    </main>
  );
};

export default ForcedPasswordChangeForm;
