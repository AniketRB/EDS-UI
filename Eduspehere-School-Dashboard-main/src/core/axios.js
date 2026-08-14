import { API_ENDPOINTS } from "@/utils/api.constants";
import { environmentVariables } from "@/utils/app.constants";
import {
  VIEWING_AS_HEADER,
  createViewingAsReadOnlyError,
  getBrowserSessionStorage,
  getViewingAsRequestPolicy,
  readViewingAsSession,
  updateViewingAsExpiry,
} from "@/pages/Dashboard/Tenant/viewing-as/utils/tenantViewingAs.utils";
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
  // Preserve feature-level headers such as Idempotency-Key while attaching auth.
  requestConfig.headers = requestConfig.headers || {};
  const accessToken = localStorage.getItem("accessToken");
  const isCookieOnlyRefresh = requestConfig.url?.includes(
    API_ENDPOINTS.AUTH.REFRESH_TOKEN
  );
  if (accessToken && !isCookieOnlyRefresh) {
    requestConfig.headers.Authorization = `Bearer ${accessToken}`;
  }

  const viewingAsSession = readViewingAsSession(getBrowserSessionStorage());
  const viewingAsPolicy = getViewingAsRequestPolicy({
    method: requestConfig.method,
    url: requestConfig.url,
    sessionId: viewingAsSession?.id,
    refreshPath: API_ENDPOINTS.AUTH.REFRESH_TOKEN,
    allowedControlPaths: [
      API_ENDPOINTS.AUTH.LOGIN,
      API_ENDPOINTS.AUTH.LOGOUT,
      API_ENDPOINTS.AUTH.REFRESH_TOKEN,
    ],
  });
  if (typeof requestConfig.headers.delete === "function") {
    requestConfig.headers.delete(VIEWING_AS_HEADER);
  } else {
    delete requestConfig.headers[VIEWING_AS_HEADER];
    delete requestConfig.headers[VIEWING_AS_HEADER.toLowerCase()];
  }
  if (viewingAsPolicy.blockRequest) {
    return Promise.reject(createViewingAsReadOnlyError());
  }
  if (viewingAsPolicy.attachHeader) {
    if (typeof requestConfig.headers.set === "function") {
      requestConfig.headers.set(VIEWING_AS_HEADER, viewingAsSession.id);
    } else {
      requestConfig.headers[VIEWING_AS_HEADER] = viewingAsSession.id;
    }
  }
  return requestConfig;
});

plainAxios.interceptors.request.use((requestConfig) => {
  requestConfig.headers = requestConfig.headers || {};
  const accessToken = localStorage.getItem("accessToken");
  const isCookieOnlyRefresh = requestConfig.url?.includes(
    API_ENDPOINTS.AUTH.REFRESH_TOKEN
  );
  if (accessToken && !isCookieOnlyRefresh) {
    requestConfig.headers.Authorization = `Bearer ${accessToken}`;
  }
  return requestConfig;
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });

  failedQueue = [];
};

// Response interceptor for automatic token refresh
axiosInstance.interceptors.response.use(
  (response) => {
    const mode = response?.headers?.["x-viewing-as-mode"];
    const expiresAt = response?.headers?.["x-viewing-as-expires-at"];
    if (mode === "read-only" && expiresAt) {
      updateViewingAsExpiry(getBrowserSessionStorage(), expiresAt);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (
      !originalRequest ||
      originalRequest.url?.includes(API_ENDPOINTS.AUTH.LOGIN) ||
      originalRequest.url?.includes(API_ENDPOINTS.AUTH.REFRESH_TOKEN) ||
      originalRequest.url?.includes(API_ENDPOINTS.AUTH.CHANGE_PASSWORD)
    ) {
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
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
        const response = await axiosInstance.post(API_ENDPOINTS.AUTH.REFRESH_TOKEN);
        if (response?.data?.data?.accessToken) {
          localStorage.setItem("accessToken", response.data.data.accessToken);
        }
        processQueue(null);
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        if (typeof window !== "undefined") {
          localStorage.removeItem("user");
          localStorage.removeItem("accessToken");
          window.location.replace("/");
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
