import { plainAxios } from "@/core/axios";
import {
  beginViewingAs,
  clearAuthSession,
} from "@/store/slices/auth.slice";
import { API_ENDPOINTS } from "@/utils/api.constants";
import { environmentVariables } from "@/utils/app.constants";
import {
  captureViewingAsEntry,
  clearViewingAsSession,
  getSafeSchoolAppUrl,
  isViewingAsUuid,
  subscribeViewingAs,
  viewingAsFailureMessage,
} from "@/utils/viewing-as";
import { useQueryClient } from "@tanstack/react-query";
import PropTypes from "prop-types";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";
import { useDispatch } from "react-redux";
import { ViewingAsContextValue } from "./viewing-as-value";

const initialViewingAsState = () => captureViewingAsEntry();

export const ViewingAsProvider = ({ children }) => {
  const [state, setState] = useState(initialViewingAsState);
  const [isEnding, setIsEnding] = useState(false);
  const [endError, setEndError] = useState(null);
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const schoolAppUrl = getSafeSchoolAppUrl(
    environmentVariables.SCHOOL_APP_URL,
    environmentVariables.ENV,
  );

  const clearTargetState = useCallback(() => {
    dispatch(clearAuthSession());
    queryClient.clear();
  }, [dispatch, queryClient]);

  useLayoutEffect(() => {
    if (state.status !== "inactive") {
      clearTargetState();
      if (state.status === "active") dispatch(beginViewingAs());
    }
    // Entry cleanup must run once before authenticated child effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () =>
      subscribeViewingAs((event) => {
        if (event.type === "validated") {
          setState((current) =>
            current.sessionId === event.sessionId
              ? {
                  ...current,
                  status: "active",
                  expiresAt: event.expiresAt,
                  reason: null,
                  message: null,
                }
              : current,
          );
          return;
        }

        if (event.type === "invalidated") {
          clearTargetState();
          setState({
            status: "invalid",
            sessionId: event.sessionId,
            expiresAt: null,
            reason: event.reason,
            message: event.message,
          });
        }
      }),
    [clearTargetState],
  );

  useEffect(() => {
    if (state.status !== "active" || !state.expiresAt) return undefined;
    const remaining = Date.parse(state.expiresAt) - Date.now();
    if (remaining <= 0) {
      clearViewingAsSession();
      clearTargetState();
      setState((current) => ({
        ...current,
        status: "invalid",
        reason: "expired",
        message: viewingAsFailureMessage("expired"),
      }));
      return undefined;
    }

    const timer = window.setTimeout(() => {
      clearViewingAsSession();
      clearTargetState();
      setState((current) => ({
        ...current,
        status: "invalid",
        reason: "expired",
        message: viewingAsFailureMessage("expired"),
      }));
    }, Math.min(remaining, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [clearTargetState, state.expiresAt, state.status]);

  const returnToSchoolApp = useCallback(() => {
    clearViewingAsSession();
    clearTargetState();
    window.location.assign(schoolAppUrl);
  }, [clearTargetState, schoolAppUrl]);

  const endPreview = useCallback(async () => {
    if (!isViewingAsUuid(state.sessionId) || isEnding) return;
    setIsEnding(true);
    setEndError(null);
    try {
      await plainAxios.patch(
        API_ENDPOINTS.SCHOOL.VIEWING_AS.END(state.sessionId),
        {},
      );
      returnToSchoolApp();
    } catch (error) {
      setEndError(
        error?.response?.data?.message ||
          error?.message ||
          "The preview could not be ended. Try again.",
      );
    } finally {
      setIsEnding(false);
    }
  }, [isEnding, returnToSchoolApp, state.sessionId]);

  const value = useMemo(
    () => ({
      ...state,
      isActive: state.status === "active",
      isReadOnly: state.status === "active",
      isEnding,
      endError,
      canEnd: isViewingAsUuid(state.sessionId),
      endPreview,
      returnToSchoolApp,
    }),
    [endError, endPreview, isEnding, returnToSchoolApp, state],
  );

  return (
    <ViewingAsContextValue.Provider value={value}>
      {children}
    </ViewingAsContextValue.Provider>
  );
};

ViewingAsProvider.propTypes = {
  children: PropTypes.node.isRequired,
};
