import { handlePostRequest } from "@/api/common.api";
import {
  forgotPasswordFormSchema,
  loginFormSchema,
  resetPasswordFormSchema,
} from "@/schemas/schemas";
import { clearUser, setUser } from "@/store/slices/auth.slice";
import { API_ENDPOINTS } from "@/utils/api.constants";
import { environmentVariables, routes } from "@/utils/app.constants";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { useState } from "react";
import { plainAxios } from "@/core/axios";
import {
  clearManagedViewingAsSession,
  clearViewingAsSession,
  getBrowserSessionStorage,
} from "@/pages/Dashboard/Tenant/viewing-as/utils/tenantViewingAs.utils";
import {
  clearCachedSessionArtifacts,
  extractAuthAccessToken,
  extractSafeSessionPayload,
  isAcceptedStaffSession,
  isStudentSession,
  isTenantStaffSession,
} from "@/pages/Auth/utils/session.utils";

const STAFF_RECOVERY_ACCOUNT_TYPE = "User";

/**
 * Login
 * @returns {Object} adminLoginForm, onSubmit, isSignInPending
 */
export const useLogin = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const adminLoginForm = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = (data) => {
    signInMutation(data);
  };

  const { mutate: signInMutation, isPending: isSignInPending } = useMutation({
    mutationFn: (data) => handlePostRequest(API_ENDPOINTS.AUTH.LOGIN, data),

    onSuccess: async (data) => {
      const payload = extractSafeSessionPayload(data);
      adminLoginForm.reset({ email: "", password: "" });

      if (!isAcceptedStaffSession(payload)) {
        clearCachedSessionArtifacts(
          typeof window === "undefined" ? null : window.localStorage
        );
        await plainAxios.post(API_ENDPOINTS.AUTH.LOGOUT).catch(() => undefined);
        dispatch(clearUser());
        queryClient.clear();

        if (isStudentSession(payload) && typeof window !== "undefined") {
          window.location.assign(environmentVariables.STUDENT_PORTAL_URL);
          return;
        }
        toast.error("This account cannot use the EduSphere staff dashboard");
        return;
      }

      const accessToken = extractAuthAccessToken(data);
      if (accessToken && typeof window !== "undefined") {
        window.localStorage.setItem("accessToken", accessToken);
      }
      const sessionStorage = getBrowserSessionStorage();
      clearViewingAsSession(sessionStorage);
      clearManagedViewingAsSession(sessionStorage);
      dispatch(setUser(payload));
      toast.success("Login successful");
      navigate(
        isTenantStaffSession(payload)
          ? routes.TENANT.routes.overview.path
          : routes.SYSTEM_ADMIN.routes.schools.path
      );
    },

    onError: (error) => {
      toast.error(error?.message || "Login failed");
    },
  });

  return { adminLoginForm, onSubmit, isSignInPending };
};

/**
 * Logout
 * @returns {Object} logutAdmin, isLogoutPending
 */
export const useLogout = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const logutAdmin = () => {
    let confirmLogout = window.confirm("Are you sure you want to logout?");

    if (!confirmLogout) return;

    logoutMutation();
  };

  const { mutate: logoutMutation, isPending: isLogoutPending } = useMutation({
    mutationFn: () => handlePostRequest(API_ENDPOINTS.AUTH.LOGOUT),

    onSuccess: () => {
      const sessionStorage = getBrowserSessionStorage();
      clearViewingAsSession(sessionStorage);
      clearManagedViewingAsSession(sessionStorage);
      dispatch(clearUser());
      localStorage.removeItem("accessToken");
      queryClient.resetQueries();
      toast.success("Logout successful");
      navigate(routes.CORE.path);
    },

    onError: (error) => {
      toast.error(error?.message || "Logout failed");
    },
  });

  return { logutAdmin, isLogoutPending };
};

/**
 * Forgot Password
 * @returns {Object} forgotPassword, isForgotPasswordPending
 */
export const useForgotPassword = () => {
  const [open, setOpen] = useState(false);
  const forgotPasswordForm = useForm({
    resolver: zodResolver(forgotPasswordFormSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = (data) => {
    forgotPasswordMutation({
      ...data,
      userType: STAFF_RECOVERY_ACCOUNT_TYPE,
    });
  };

  const { mutate: forgotPasswordMutation, isPending: isForgotPasswordPending } =
    useMutation({
      mutationFn: (data) =>
        handlePostRequest(API_ENDPOINTS.AUTH.ACCOUNT_RECOVERY_REQUEST, data),

      onSuccess: () => {
        setOpen(false);
        toast.success("Password reset link sent successfully");
      },

      onError: (error) => {
        toast.error(error?.message || "Password reset failed");
      },
    });

  return {
    forgotPasswordForm,
    onSubmit,
    isForgotPasswordPending,
    open,
    setOpen,
  };
};

/**
 * Reset Password
 * @returns {Object} resetPassword, isResetPasswordPending
 */
export const useResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const resetPasswordForm = useForm({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: {
      email: searchParams.get("email") || "",
      token: searchParams.get("token") || "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = (data) => {
    resetPasswordMutation({
      ...data,
      userType: STAFF_RECOVERY_ACCOUNT_TYPE,
    });
  };

  const { mutate: resetPasswordMutation, isPending: isResetPasswordPending } =
    useMutation({
      mutationFn: (data) =>
        handlePostRequest(API_ENDPOINTS.AUTH.RESET_PASSWORD, data),

      onSuccess: () => {
        toast.success(
          "Your password has been reset successfully! Please login"
        );
        navigate(routes.CORE.path);
      },

      onError: (error) => {
        toast.error(error?.message || "Password reset failed");
      },
    });

  return {
    resetPasswordForm,
    onSubmit,
    isResetPasswordPending,
  };
};
