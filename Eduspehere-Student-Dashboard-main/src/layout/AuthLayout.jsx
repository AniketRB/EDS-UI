import ForcedPasswordChangeForm from "@/components/auth/ForcedPasswordChangeForm";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SchoolContextProvider } from "@/contexts/SchoolContext";
import axiosInstance, { plainAxios } from "@/core/axios";
import { useViewingAs } from "@/hooks/useViewingAs";
import {
  beginViewingAs,
  clearAuthSession,
  selectAuthPayload,
  selectUser,
  setAuthSession,
  setViewingAsAuthSession,
} from "@/store/slices/auth.slice";
import { API_ENDPOINTS } from "@/utils/api.constants";
import {
  isStudentSession,
  normalizeAuthResponse,
  normalizeViewingAsAuthResponse,
  requiresPasswordChange,
} from "@/utils/auth-session";
import { routes } from "@/utils/nav.constant";
import { Eye, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, Outlet } from "react-router-dom";

const AuthLayout = () => {
  const user = useSelector(selectUser);
  const payload = useSelector(selectAuthPayload);
  const dispatch = useDispatch();
  const viewingAs = useViewingAs();
  const [authChecked, setAuthChecked] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    const checkAuth = async () => {
      setAuthChecked(false);
      setAuthError(null);

      if (viewingAs.status === "invalid") {
        dispatch(clearAuthSession());
        setAuthChecked(true);
        return;
      }

      try {
        const session = viewingAs.isActive
          ? normalizeViewingAsAuthResponse(
              (await axiosInstance.get(API_ENDPOINTS.AUTH.ME)).data,
            )
          : normalizeAuthResponse(
              (
                await plainAxios.post(API_ENDPOINTS.AUTH.REFRESH_TOKEN, {})
              ).data,
            );

        if (!isStudentSession(session)) {
          if (!viewingAs.isActive) {
            await plainAxios
              .post(API_ENDPOINTS.AUTH.LOGOUT, {})
              .catch(() => undefined);
          }
          throw new Error(
            viewingAs.isActive
              ? "This preview target is not a tenant student account."
              : "This portal accepts tenant student accounts only",
          );
        }

        if (viewingAs.isActive && requiresPasswordChange(session)) {
          throw new Error(
            "This student must complete account setup before support preview is available.",
          );
        }

        if (active) {
          dispatch(
            viewingAs.isActive
              ? setViewingAsAuthSession(session)
              : setAuthSession(session),
          );
        }
      } catch (error) {
        if (!active) return;

        dispatch(
          viewingAs.isActive ? beginViewingAs() : clearAuthSession(),
        );
        if (viewingAs.isActive || error?.response?.status !== 401) {
          setAuthError(
            error?.response?.data?.message ||
              error?.message ||
              "Unable to verify your session"
          );
        }
      } finally {
        if (active) setAuthChecked(true);
      }
    };

    checkAuth();
    return () => {
      active = false;
    };
  }, [dispatch, retryCount, viewingAs.isActive, viewingAs.status]);

  if (!authChecked) {
    return (
      <main
        role="status"
        aria-live="polite"
        className="min-h-screen flex items-center justify-center bg-gray-50"
      >
        <div className="flex items-center gap-2">
          <LoadingSpinner />
          <span className="text-gray-600">Checking authentication...</span>
        </div>
      </main>
    );
  }

  if (
    viewingAs.status === "invalid" ||
    (viewingAs.isActive && (!user || authError))
  ) {
    const message =
      viewingAs.message ||
      authError ||
      "The read-only support preview could not be verified.";
    return (
      <main className="flex min-h-screen items-center justify-center bg-amber-50 p-4">
        <Card className="w-full max-w-xl border-amber-200">
          <CardContent className="p-6 sm:p-8">
            <Eye className="size-10 text-amber-700" aria-hidden="true" />
            <h1 className="mt-4 text-2xl font-semibold text-gray-950">
              Support preview unavailable
            </h1>
            <p className="mt-3 text-sm leading-6 text-gray-700" role="alert">
              {message}
            </p>
            {viewingAs.endError ? (
              <p className="mt-3 text-sm text-red-700" role="alert">
                {viewingAs.endError}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              {viewingAs.isActive ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRetryCount((value) => value + 1)}
                >
                  <RefreshCw aria-hidden="true" /> Retry preview
                </Button>
              ) : null}
              {viewingAs.canEnd ? (
                <Button
                  type="button"
                  onClick={viewingAs.endPreview}
                  disabled={viewingAs.isEnding}
                >
                  {viewingAs.isEnding ? "Ending preview..." : "End preview"}
                </Button>
              ) : null}
              <Button
                type="button"
                variant={viewingAs.canEnd ? "outline" : "default"}
                onClick={viewingAs.returnToSchoolApp}
              >
                Return to school portal
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (!user || !isStudentSession({ payload, user })) {
    return (
      <Navigate
        to={routes.AUTH.LOGIN}
        replace
        state={authError ? { authError } : undefined}
      />
    );
  }

  if (requiresPasswordChange({ payload, user })) {
    return <ForcedPasswordChangeForm />;
  }

  return (
    <SchoolContextProvider>
      <Outlet />
    </SchoolContextProvider>
  );
};

export default AuthLayout;
