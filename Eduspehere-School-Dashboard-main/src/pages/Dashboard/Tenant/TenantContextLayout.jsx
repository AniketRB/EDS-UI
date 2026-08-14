import { plainAxios } from "@/core/axios";
import { clearUser, selectUser } from "@/store/slices/auth.slice";
import { API_ENDPOINTS } from "@/utils/api.constants";
import { routes } from "@/utils/app.constants";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, useNavigate } from "react-router-dom";
import {
  clearCachedSessionArtifacts,
  getSessionKind,
  isTenantStaffSession,
} from "../../Auth/utils/session.utils";
import TenantContextSkeleton from "./components/TenantContextSkeleton";
import TenantDashboardShell from "./components/TenantDashboardShell";
import TenantErrorState from "./components/TenantErrorState";
import { useTenantContext } from "./hooks/useTenantContext";
import ViewingAsUnavailable from "./viewing-as/components/ViewingAsUnavailable";
import { useViewingAsSession } from "./viewing-as/hooks/useTenantViewingAs";
import {
  clearViewingAsSession,
  getBrowserSessionStorage,
  writeViewingAsSession,
} from "./viewing-as/utils/tenantViewingAs.utils";
import {
  getTenantContextErrorStatus,
  validateTenantContext,
} from "./utils/tenantContext.utils";

const TenantContextLayout = () => {
  const session = useSelector(selectUser);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isTenantSession = isTenantStaffSession(session);
  const viewingAsSession = useViewingAsSession();
  const query = useTenantContext(isTenantSession, viewingAsSession?.id);
  const validation = query.data
    ? validateTenantContext(session, query.data, viewingAsSession)
    : { valid: false, reason: "Tenant context has not loaded." };
  const contextErrorStatus = getTenantContextErrorStatus(query.error);
  const authBoundaryError =
    query.isError &&
    (contextErrorStatus === 401 ||
      (!viewingAsSession && contextErrorStatus === 403));
  const invalidContext =
    query.isSuccess && !validation.valid && !viewingAsSession;
  const unavailablePreview =
    Boolean(viewingAsSession) &&
    ((query.isError && contextErrorStatus !== 401) ||
      (query.isSuccess && !validation.valid));

  useEffect(() => {
    if (
      !viewingAsSession ||
      viewingAsSession.target ||
      !query.isSuccess ||
      !validation.valid
    ) {
      return;
    }
    writeViewingAsSession(getBrowserSessionStorage(), {
      ...viewingAsSession,
      target: {
        id: query.data.user.id,
        kind: query.data.user.kind,
        fullName: query.data.user.fullName,
        avatarUrl: query.data.user.avatarUrl,
        roles: query.data.roles,
        profile: {},
      },
    });
  }, [query.data, query.isSuccess, validation.valid, viewingAsSession]);

  useEffect(() => {
    if (!authBoundaryError && !invalidContext) return undefined;
    let active = true;

    const clearInvalidTenantSession = async () => {
      clearCachedSessionArtifacts(
        typeof window === "undefined" ? null : window.localStorage
      );
      clearViewingAsSession(getBrowserSessionStorage());
      await plainAxios.post(API_ENDPOINTS.AUTH.LOGOUT).catch(() => undefined);
      if (!active) return;
      dispatch(clearUser());
      queryClient.clear();
      navigate(`${routes.AUTH.LOGIN}?sessionInvalid=1`, { replace: true });
    };

    clearInvalidTenantSession();
    return () => {
      active = false;
    };
  }, [authBoundaryError, dispatch, invalidContext, navigate, queryClient]);

  if (getSessionKind(session) === "SYSTEM_ADMIN") {
    return <Navigate to={routes.SYSTEM_ADMIN.routes.schools.path} replace />;
  }

  if (!isTenantSession) {
    return <Navigate to={routes.AUTH.LOGIN} replace />;
  }

  if (query.isLoading || authBoundaryError || invalidContext) {
    return <TenantContextSkeleton />;
  }

  if (unavailablePreview) {
    return (
      <ViewingAsUnavailable
        session={viewingAsSession}
        error={query.error}
        reason={validation.valid ? null : validation.reason}
      />
    );
  }

  if (query.isError) {
    return (
      <div className="min-h-screen bg-muted/30 p-4 sm:p-6">
        <div className="mx-auto max-w-3xl">
          <TenantErrorState
            error={query.error}
            onRetry={query.refetch}
            title="School context could not be loaded"
          />
        </div>
      </div>
    );
  }

  return (
    <TenantDashboardShell
      context={query.data}
      viewingAsSession={viewingAsSession}
    />
  );
};

export default TenantContextLayout;
