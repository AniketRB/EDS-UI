import { API_ENDPOINTS } from "@/utils/api.constants";
import { environmentVariables } from "@/utils/app.constants";
import {
  clearAuthSession,
  selectAccessToken,
  selectIsViewingAs,
  setAuthSession,
} from "@/store/slices/auth.slice";
import store from "@/store/store";
import {
  getStoredAccessToken,
  isStudentSession,
  normalizeAuthResponse,
  requiresPasswordChange,
} from "@/utils/auth-session";
import {
  applyViewingAsRequest,
  handleViewingAsResponseError,
  validateViewingAsResponse,
} from "@/utils/viewing-as";
import {
  classifyStudentApiFailure,
  STUDENT_API_FAILURE_KIND,
} from "@/utils/http-session";
import axios from "axios";

export const plainAxios = axios.create({
  baseURL:
    environmentVariables.ENV === "development"
      ? environmentVariables.BASE_DEV_API_URL
      : environmentVariables.BASE_PROD_API_URL,
  withCredentials: true,
});

// Create an Axios instance
const axiosInstance = axios.create({
  baseURL:
    environmentVariables.ENV === "development"
      ? environmentVariables.BASE_DEV_API_URL
      : environmentVariables.BASE_PROD_API_URL,
  withCredentials: true, // Send cookies with requests (for cross-origin requests)
});

axiosInstance.interceptors.request.use((requestConfig) => {
  const previewConfig = applyViewingAsRequest(
    requestConfig,
    undefined,
    Date.now(),
    selectIsViewingAs(store.getState()),
  );
  const accessToken =
    selectAccessToken(store.getState()) || getStoredAccessToken();

  if (
    !previewConfig._viewingAsSessionId &&
    accessToken &&
    !previewConfig.headers.Authorization
  ) {
    previewConfig.headers.Authorization = `Bearer ${accessToken}`;
  }

  return previewConfig;
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });

  failedQueue = [];
};

// Response interceptor for automatic token refresh
axiosInstance.interceptors.response.use(
  (response) => {
    validateViewingAsResponse(response);
    return response;
  },
  async (error) => {
    if (handleViewingAsResponseError(error)) {
      return Promise.reject(error);
    }

    const originalRequest = error.config;
    const isRefreshRequest =
      originalRequest?.url === API_ENDPOINTS.AUTH.REFRESH_TOKEN;
    const isLoginRequest = originalRequest?.url === API_ENDPOINTS.AUTH.LOGIN;
    const isLogoutRequest = originalRequest?.url === API_ENDPOINTS.AUTH.LOGOUT;
    const isChangePasswordRequest =
      originalRequest?.url === API_ENDPOINTS.AUTH.CHANGE_PASSWORD;
    const isIncorrectCurrentPassword =
      isChangePasswordRequest &&
      error.response?.data?.message === "Current password is incorrect";

    if (
      classifyStudentApiFailure(error.response?.status) ===
        STUDENT_API_FAILURE_KIND.AUTHENTICATION &&
      originalRequest &&
      !originalRequest._retry &&
      !isRefreshRequest &&
      !isLoginRequest &&
      !isIncorrectCurrentPassword
    ) {
      if (isRefreshing) {
        return new Promise(function (resolve, reject) {
          failedQueue.push({ resolve, reject });
        })
          .then(() => {
            return axiosInstance(originalRequest);
          })
          .catch((err) => {
            return Promise.reject(err);
          });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const response = await plainAxios.post(
          API_ENDPOINTS.AUTH.REFRESH_TOKEN,
          {},
        );
        const session = normalizeAuthResponse(response.data);

        if (!isStudentSession(session)) {
          await plainAxios
            .post(API_ENDPOINTS.AUTH.LOGOUT, {})
            .catch(() => undefined);
          throw new Error(
            "This session does not belong to a tenant student account",
          );
        }

        store.dispatch(setAuthSession(session));

        if (
          requiresPasswordChange(session) &&
          !isLogoutRequest &&
          !isChangePasswordRequest
        ) {
          const passwordChangeError = new Error(
            "Password change is required before student data can be accessed",
          );
          processQueue(passwordChangeError);
          return Promise.reject(passwordChangeError);
        }

        processQueue(null);
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError);
        store.dispatch(clearAuthSession());
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default axiosInstance;
