import axiosInstance from "@/core/axios";
import { API_ENDPOINTS, QUERY_KEYS } from "@/utils/api.constants";
import { useQuery } from "@tanstack/react-query";
import { MessageCircleHeart, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

const labels = {
  EASY: "Easy",
  DIFFICULT: "Difficult",
  FUN: "Fun",
  INTERESTING: "Interesting",
  LOGICAL: "Logical",
  CONFUSING: "Confusing",
  THOUGHT_PROVOKING: "Thought-provoking",
};

const ResponseFeedbackAnalyticsCard = () => {
  const query = useQuery({
    queryKey: QUERY_KEYS.TENANT.RESPONSE_FEEDBACK_ANALYTICS,
    queryFn: async () => {
      const response = await axiosInstance.get(
        API_ENDPOINTS.SCHOOL.RESPONSE_FEEDBACK_ANALYTICS,
      );
      return response?.data?.data ?? response?.data;
    },
    retry: false,
    staleTime: 60_000,
  });
  const data = query.data;
  const counts = data?.tagCounts ?? {};
  const maximum = Math.max(1, ...Object.values(counts).map(Number));

  return (
    <section className="tenant-section-card">
      <div className="tenant-section-card__header">
        <div>
          <h2 className="flex items-center gap-2 font-semibold">
            <MessageCircleHeart className="size-4 text-violet-700" />
            How students experienced the work
          </h2>
          <p className="text-sm text-muted-foreground">
            Anonymous aggregate signals from submitted Sparks, quiz questions,
            and learning activities. These never affect scores.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={query.isFetching}
          onClick={() => query.refetch()}
        >
          <RefreshCw className={query.isFetching ? "animate-spin" : ""} />
          Refresh
        </Button>
      </div>
      {query.isLoading ? (
        <div className="h-36 animate-pulse bg-muted/40" />
      ) : query.isError ? (
        <p className="p-5 text-sm text-red-700">
          Student experience signals could not be loaded.
        </p>
      ) : data?.totalResponses ? (
        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(labels).map(([tag, label]) => {
            const count = Number(counts[tag] ?? 0);
            return (
              <div key={tag} className="rounded-xl border bg-muted/20 p-3">
                <div className="flex justify-between gap-3 text-sm">
                  <span>{label}</span>
                  <strong>{count}</strong>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-violet-500"
                    style={{ width: `${(count / maximum) * 100}%` }}
                  />
                </div>
              </div>
            );
          })}
          <p className="text-xs text-muted-foreground sm:col-span-2 lg:col-span-4">
            {data.totalResponses} submitted feedback response
            {data.totalResponses === 1 ? "" : "s"} in the current aggregate.
          </p>
        </div>
      ) : (
        <p className="p-6 text-center text-sm text-muted-foreground">
          Experience signals will appear after students submit feedback.
        </p>
      )}
    </section>
  );
};

export default ResponseFeedbackAnalyticsCard;
