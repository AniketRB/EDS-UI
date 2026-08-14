import { handleGetRequest } from "@/api/common.api";
import LoadingSpinner from "@/components/custom/utils/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { plainAxios } from "@/core/axios";
import {
  clearAuthSession,
  selectAuthSession,
} from "@/store/slices/auth.slice";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { routes } from "@/utils/nav.constant";
import { useViewingAs } from "@/hooks/useViewingAs";
import {
  getCapabilityState,
  normalizeSchoolContext,
} from "@/utils/school-context";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";
import {
  useCallback,
  useMemo,
  useState,
} from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import PropTypes from "prop-types";
import { SchoolContextValue } from "./school-context-value";

const getContextErrorMessage = (error) => {
  if (
    ["TENANT_MISMATCH", "USER_MISMATCH", "WRONG_USER_KIND"].includes(
      error?.code
    )
  ) {
    return "This session could not be matched to the requested school. Sign in again before continuing.";
  }

  return (
    error?.message ||
    "The school context is temporarily unavailable. No student data has been loaded."
  );
};

export const SchoolContextProvider = ({ children }) => {
  const authSession = useSelector(selectAuthSession);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const viewingAs = useViewingAs();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const authSchoolId = authSession?.payload?.schoolId;
  const authUserId = authSession?.payload?.userId || authSession?.payload?.id;

  const contextQuery = useQuery({
    queryKey: [QUERY_KEYS.SCHOOL.CONTEXT, authSchoolId, authUserId],
    queryFn: async () =>
      normalizeSchoolContext(
        await handleGetRequest(API_ENDPOINTS.SCHOOL.CONTEXT),
        authSession
      ),
    enabled: Boolean(authSchoolId && authUserId),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const signOut = useCallback(async () => {
    setIsSigningOut(true);
    await plainAxios
      .post(API_ENDPOINTS.AUTH.LOGOUT, {})
      .catch(() => undefined);
    dispatch(clearAuthSession());
    queryClient.clear();
    navigate(routes.AUTH.LOGIN, { replace: true });
  }, [dispatch, navigate, queryClient]);

  const value = useMemo(() => {
    if (!contextQuery.data) return null;

    return {
      context: contextQuery.data,
      capability: (key) => getCapabilityState(contextQuery.data, key),
      refresh: contextQuery.refetch,
    };
  }, [contextQuery.data, contextQuery.refetch]);

  if (contextQuery.isLoading) {
    return (
      <main
        role="status"
        aria-live="polite"
        className="min-h-screen flex items-center justify-center bg-gray-50"
      >
        <div className="flex items-center gap-3 rounded-lg border bg-white p-5 shadow-sm">
          <LoadingSpinner />
          <span className="text-gray-700">Loading your school...</span>
        </div>
      </main>
    );
  }

  if (contextQuery.isError || !value) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <section
          aria-labelledby="school-context-error-title"
          className="w-full max-w-lg rounded-xl border bg-white p-6 shadow-sm"
        >
          <AlertCircle className="mb-4 size-9 text-amber-600" aria-hidden="true" />
          <h1
            id="school-context-error-title"
            className="text-xl font-semibold text-gray-950"
          >
            School context unavailable
          </h1>
          <p className="mt-2 text-sm leading-6 text-gray-600" role="alert">
            {getContextErrorMessage(contextQuery.error)}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={() => contextQuery.refetch()}
              disabled={contextQuery.isFetching || isSigningOut}
            >
              {contextQuery.isFetching ? "Retrying..." : "Retry"}
            </Button>
            {viewingAs.isReadOnly ? (
              <Button
                type="button"
                variant="outline"
                onClick={viewingAs.endPreview}
                disabled={viewingAs.isEnding}
              >
                {viewingAs.isEnding ? "Ending preview..." : "End preview"}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={signOut}
                disabled={isSigningOut}
              >
                {isSigningOut ? "Signing out..." : "Sign in again"}
              </Button>
            )}
          </div>
          {viewingAs.endError ? (
            <p className="mt-3 text-sm text-red-700" role="alert">
              {viewingAs.endError}
            </p>
          ) : null}
        </section>
      </main>
    );
  }

  return (
    <SchoolContextValue.Provider value={value}>
      {children}
    </SchoolContextValue.Provider>
  );
};

SchoolContextProvider.propTypes = {
  children: PropTypes.node.isRequired,
};
