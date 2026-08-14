import {
  handleGetRequest,
  handlePatchRequest,
  handlePostRequest,
} from "@/api/common.api";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  VIEWING_AS_CHANGE_EVENT,
  buildViewingAsStartPayload,
  buildViewingAsTargetSearchParams,
  clearManagedViewingAsSession,
  clearViewingAsSession,
  getBrowserSessionStorage,
  getViewingAsErrorMessage,
  projectViewingAsSession,
  projectViewingAsTarget,
  readManagedViewingAsSession,
  readViewingAsSession,
} from "../utils/tenantViewingAs.utils";

const selectPayload = (response) => response?.data ?? response;

const projectTargetsPayload = (response) => {
  const payload = selectPayload(response);
  return {
    items: (Array.isArray(payload?.items) ? payload.items : [])
      .map(projectViewingAsTarget)
      .filter(Boolean),
    pagination: payload?.pagination ?? null,
  };
};

export const useTenantViewingAsTargets = (filters, enabled = true) =>
  useQuery({
    queryKey: [...QUERY_KEYS.TENANT.VIEWING_AS_TARGETS, filters],
    queryFn: () =>
      handleGetRequest(
        `${API_ENDPOINTS.SCHOOL.VIEWING_AS_TARGETS}?${buildViewingAsTargetSearchParams(filters)}`,
      ),
    select: projectTargetsPayload,
    placeholderData: keepPreviousData,
    enabled,
  });

export const useStartTenantViewingAsSession = () =>
  useMutation({
    mutationFn: async ({ targetUserId, reason }) => {
      const response = await handlePostRequest(
        API_ENDPOINTS.SCHOOL.VIEWING_AS_SESSIONS,
        buildViewingAsStartPayload(targetUserId, reason),
      );
      const session = projectViewingAsSession(selectPayload(response));
      if (!session?.target || session.readOnly !== true) {
        throw new Error("The server returned an invalid Viewing As session.");
      }
      return session;
    },
  });

export const useEndTenantViewingAsSession = () =>
  useMutation({
    mutationFn: (sessionId) =>
      handlePatchRequest(
        API_ENDPOINTS.SCHOOL.VIEWING_AS_SESSION_END(sessionId),
      ),
  });

const useStoredSession = (reader) => {
  const [session, setSession] = useState(() => reader(getBrowserSessionStorage()));

  useEffect(() => {
    const update = () => setSession(reader(getBrowserSessionStorage()));
    window.addEventListener(VIEWING_AS_CHANGE_EVENT, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(VIEWING_AS_CHANGE_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, [reader]);

  return session;
};

export const useViewingAsSession = () => useStoredSession(readViewingAsSession);

export const useManagedViewingAsSession = () =>
  useStoredSession(readManagedViewingAsSession);

export const useViewingAsCountdown = (expiresAt) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!expiresAt) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);
  return now;
};

export const useEndViewingAsAndReturn = (session, { managed = false } = {}) => {
  const mutation = useEndTenantViewingAsSession();
  const queryClient = useQueryClient();

  const endAndReturn = async () => {
    if (!session?.id) return;
    let serverConfirmed = false;
    try {
      await mutation.mutateAsync(session.id);
      serverConfirmed = true;
    } catch (error) {
      toast.warning(
        `${getViewingAsErrorMessage(error)} Returning to the administrator workspace locally.`,
      );
    } finally {
      const storage = getBrowserSessionStorage();
      if (managed) clearManagedViewingAsSession(storage);
      else clearViewingAsSession(storage);
      queryClient.clear();
    }

    if (serverConfirmed) toast.success("Read-only preview ended");
    if (typeof window !== "undefined") {
      window.location.replace(
        session.returnPath || "/dashboard/tenant/viewing-as",
      );
    }
  };

  return { ...mutation, endAndReturn };
};
