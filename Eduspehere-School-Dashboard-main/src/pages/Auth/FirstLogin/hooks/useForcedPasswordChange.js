import { plainAxios } from "@/core/axios";
import { clearUser, setUser } from "@/store/slices/auth.slice";
import { API_ENDPOINTS } from "@/utils/api.constants";
import { routes } from "@/utils/app.constants";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  clearCachedSessionArtifacts,
  extractAuthAccessToken,
  extractSafeSessionPayload,
  validateCompletedPasswordChangeSession,
} from "../../utils/session.utils";
import {
  buildPasswordChangePayload,
  getPasswordChangeErrorMessage,
  isPasswordChangeConfirmed,
} from "../utils/passwordChange.utils";

export const useForcedPasswordChange = ({ form, user }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestError, setRequestError] = useState(null);

  const endLocalSession = () => {
    dispatch(clearUser());
    clearCachedSessionArtifacts(
      typeof window === "undefined" ? null : window.localStorage
    );
    queryClient.clear();
  };

  const requestLoginWithNewPassword = async () => {
    await plainAxios.post(API_ENDPOINTS.AUTH.LOGOUT).catch(() => undefined);
    endLocalSession();
    navigate(`${routes.AUTH.LOGIN}?passwordChanged=1`, { replace: true });
  };

  const submitPasswordChange = async (values) => {
    setIsSubmitting(true);
    setRequestError(null);
    form.clearErrors("currentPassword");

    let changeResponse;
    try {
      changeResponse = await plainAxios.post(
        API_ENDPOINTS.AUTH.CHANGE_PASSWORD,
        buildPasswordChangePayload(values)
      );
    } catch (error) {
      if (error?.response?.status === 401) {
        form.setError(
          "currentPassword",
          {
            type: "server",
            message:
              error?.response?.data?.message || "Current password is incorrect",
          },
          { shouldFocus: true }
        );
      } else {
        setRequestError(getPasswordChangeErrorMessage(error));
      }
      setIsSubmitting(false);
      return;
    }

    if (!isPasswordChangeConfirmed(changeResponse)) {
      setRequestError("The server did not confirm the password change.");
      setIsSubmitting(false);
      return;
    }

    // Remove all password values from form memory before refreshing the session.
    form.reset({ currentPassword: "", newPassword: "", confirmPassword: "" });

    try {
      const refreshResponse = await plainAxios.post(
        API_ENDPOINTS.AUTH.REFRESH_TOKEN
      );
      const refreshedUser = extractSafeSessionPayload(refreshResponse);
      const validation = validateCompletedPasswordChangeSession(
        user,
        refreshedUser
      );
      if (!validation.valid) throw new Error(validation.reason);

      const accessToken = extractAuthAccessToken(refreshResponse);
      if (accessToken && typeof window !== "undefined") {
        window.localStorage.setItem("accessToken", accessToken);
      }
      queryClient.clear();
      dispatch(setUser(refreshedUser));
      setIsSubmitting(false);
    } catch {
      await requestLoginWithNewPassword();
    }
  };

  return { submitPasswordChange, isSubmitting, requestError };
};
