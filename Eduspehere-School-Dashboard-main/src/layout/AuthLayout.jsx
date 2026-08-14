import {
  clearUser,
  selectUser,
  setUser,
} from "@/store/slices/auth.slice";
import { environmentVariables, routes } from "@/utils/app.constants";
import { useEffect, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Navigate, Outlet } from "react-router-dom";
import { API_ENDPOINTS } from "@/utils/api.constants";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { plainAxios } from "@/core/axios";
import ForcedPasswordChange from "@/pages/Auth/FirstLogin/ForcedPasswordChange";
import {
  clearCachedSessionArtifacts,
  extractAuthAccessToken,
  extractSafeSessionPayload,
  isAcceptedStaffSession,
  isStudentSession,
  requiresForcedPasswordChange,
} from "@/pages/Auth/utils/session.utils";
import { useQueryClient } from "@tanstack/react-query";
import {
  clearManagedViewingAsSession,
  clearViewingAsSession,
  getBrowserSessionStorage,
} from "@/pages/Dashboard/Tenant/viewing-as/utils/tenantViewingAs.utils";

const AuthLayout = () => {
  const user = useSelector(selectUser);
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const clearSession = () => {
      dispatch(clearUser());
      clearCachedSessionArtifacts(
        typeof window === "undefined" ? null : window.localStorage
      );
      const sessionStorage = getBrowserSessionStorage();
      clearViewingAsSession(sessionStorage);
      clearManagedViewingAsSession(sessionStorage);
      queryClient.clear();
    };

    const checkAuth = async () => {
      try {
        const response = await plainAxios.post(API_ENDPOINTS.AUTH.REFRESH_TOKEN);
        const payload = extractSafeSessionPayload(response);

        if (!isAcceptedStaffSession(payload)) {
          clearCachedSessionArtifacts(
            typeof window === "undefined" ? null : window.localStorage
          );
          await plainAxios.post(API_ENDPOINTS.AUTH.LOGOUT).catch(() => undefined);
          clearSession();
          if (isStudentSession(payload) && typeof window !== "undefined") {
            window.location.replace(environmentVariables.STUDENT_PORTAL_URL);
          }
          return;
        }

        const accessToken = extractAuthAccessToken(response);
        if (accessToken && typeof window !== "undefined") {
          window.localStorage.setItem("accessToken", accessToken);
        }
        dispatch(setUser(payload));
      } catch {
        clearSession();
      } finally {
        if (isMounted) {
          setAuthChecked(true);
          setIsLoading(false);
        }
      }
    };

    checkAuth();
    return () => {
      isMounted = false;
    };
  }, [dispatch, queryClient]);

  if (isLoading || !authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center space-x-2">
          <div className="flex items-center space-x-2">
            <LoadingSpinner />
            <span className="text-gray-600">Checking authentication...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={routes.CORE.path} replace />;
  }

  if (!isAcceptedStaffSession(user)) {
    return <Navigate to={routes.AUTH.LOGIN} replace />;
  }

  if (requiresForcedPasswordChange(user)) {
    return <ForcedPasswordChange user={user} />;
  }

  return <Outlet />;
};

export default AuthLayout;
