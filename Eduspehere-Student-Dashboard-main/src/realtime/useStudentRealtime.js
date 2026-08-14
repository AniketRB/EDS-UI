import { plainAxios } from "@/core/axios";
import { API_ENDPOINTS } from "@/utils/api.constants";
import { environmentVariables } from "@/utils/app.constants";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  getStudentRealtimeNotice,
  invalidateStudentRealtimeDomains,
} from "./studentRealtime.registry";

const getStreamUrl = () => {
  const baseUrl =
    environmentVariables.ENV === "development"
      ? environmentVariables.BASE_DEV_API_URL
      : environmentVariables.BASE_PROD_API_URL;
  return `${String(baseUrl).replace(/\/$/u, "")}${API_ENDPOINTS.SCHOOL.EVENT_STREAM}`;
};

export const useStudentRealtime = ({ enabled }) => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState(enabled ? "connecting" : "paused");
  const pendingDomains = useRef(new Set());
  const batchTimer = useRef(null);

  useEffect(() => {
    if (!enabled || typeof window === "undefined" || !window.EventSource) {
      setStatus(enabled ? "unavailable" : "paused");
      return undefined;
    }
    let active = true;
    let source = null;
    let reconnectTimer = null;
    let lastRefreshAt = 0;
    const domainQueue = pendingDomains.current;

    const flushDomains = () => {
      batchTimer.current = null;
      const domains = new Set(domainQueue);
      domainQueue.clear();
      if (domains.size > 0) {
        void invalidateStudentRealtimeDomains(queryClient, domains);
      }
    };
    const queueDomain = (domain) => {
      domainQueue.add(domain || "communications");
      if (!batchTimer.current) {
        batchTimer.current = window.setTimeout(flushDomains, 250);
      }
    };
    const connect = () => {
      if (!active) return;
      if (!window.navigator.onLine) {
        setStatus("offline");
        return;
      }
      setStatus("connecting");
      source = new EventSource(getStreamUrl(), { withCredentials: true });
      source.onopen = () => setStatus("live");
      source.addEventListener("domain-event", (message) => {
        try {
          const event = JSON.parse(message.data);
          queueDomain(event?.domain);
          const notice = getStudentRealtimeNotice(event);
          if (notice) toast.info(notice, { toastId: event.id });
        } catch {
          queueDomain("communications");
        }
      });
      source.addEventListener("resync", () => queueDomain("all"));
      source.onerror = () => {
        if (!active) return;
        setStatus(window.navigator.onLine ? "reconnecting" : "offline");
        source?.close();
        const now = Date.now();
        const refresh =
          now - lastRefreshAt >= 60_000
            ? plainAxios
                .post(API_ENDPOINTS.AUTH.REFRESH_TOKEN, {})
                .catch(() => undefined)
            : Promise.resolve();
        if (now - lastRefreshAt >= 60_000) lastRefreshAt = now;
        void refresh.finally(() => {
          reconnectTimer = window.setTimeout(connect, 5_000);
        });
      };
    };
    const handleOnline = () => {
      source?.close();
      window.clearTimeout(reconnectTimer);
      connect();
    };
    const handleOffline = () => {
      setStatus("offline");
      source?.close();
      window.clearTimeout(reconnectTimer);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    connect();
    return () => {
      active = false;
      source?.close();
      window.clearTimeout(reconnectTimer);
      window.clearTimeout(batchTimer.current);
      domainQueue.clear();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [enabled, queryClient]);

  return status;
};
