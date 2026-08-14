import { handlePostRequest } from "@/api/common.api";
import { plainAxios } from "@/core/axios";
import { loginFormSchema } from "@/schemas/schemas";
import { clearAuthSession, setAuthSession } from "@/store/slices/auth.slice";
import { API_ENDPOINTS } from "@/utils/api.constants";
import { isStudentSession, normalizeAuthResponse } from "@/utils/auth-session";
import { routes } from "@/utils/nav.constant";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

const getAuthErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const revokeRejectedSession = async () => {
  await plainAxios.post(API_ENDPOINTS.AUTH.LOGOUT, {}).catch(() => undefined);
};

export const useLogin = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const adminLoginForm = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      identifier: "",
      password: "",
    },
  });

  const { mutate: signInMutation, isPending: isSignInPending } = useMutation({
    mutationFn: async ({ identifier, password }) => {
      let response;

      try {
        response = await plainAxios.post(API_ENDPOINTS.AUTH.LOGIN, {
          identifier: identifier.trim(),
          password,
        });

        const session = normalizeAuthResponse(response.data);
        if (!isStudentSession(session)) {
          throw new Error("This portal accepts tenant student accounts only");
        }

        return session;
      } catch (error) {
        if (response) await revokeRejectedSession();
        throw error;
      }
    },

    onSuccess: (session) => {
      queryClient.clear();
      dispatch(setAuthSession(session));
      navigate(routes.DASHBOARD.routes.home.path, { replace: true });
      toast.success("Login successful");
    },

    onError: (error) => {
      dispatch(clearAuthSession());
      queryClient.clear();
      const message = getAuthErrorMessage(error, "Unable to sign in");
      adminLoginForm.setError("root.server", { message });
      toast.error(message);
    },
  });

  const onSubmit = (data) => {
    adminLoginForm.clearErrors("root.server");
    signInMutation(data);
  };

  return { adminLoginForm, onSubmit, isSignInPending };
};

export const useLogout = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { mutate: logoutMutation, isPending: isLogoutPending } = useMutation({
    mutationFn: () => handlePostRequest(API_ENDPOINTS.AUTH.LOGOUT, {}),

    onSuccess: () => {
      dispatch(clearAuthSession());
      queryClient.clear();
      toast.success("Logout successful");
      navigate(routes.AUTH.LOGIN, { replace: true });
    },

    onError: (error) => {
      toast.error(getAuthErrorMessage(error, "Unable to log out"));
    },
  });

  const logoutStudent = () => {
    const confirmLogout = window.confirm("Are you sure you want to log out?");
    if (confirmLogout) logoutMutation();
  };

  return { logoutStudent, isLogoutPending };
};
