import {
  getOwnResponseFeedback,
  saveResponseFeedback,
} from "@/api/response-feedback.api";
import { Button } from "@/components/ui/button";
import { useViewingAs } from "@/hooks/useViewingAs";
import { QUERY_KEYS } from "@/utils/api.constants";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, MessageCircleHeart } from "lucide-react";
import PropTypes from "prop-types";
import { useEffect, useState } from "react";

const tagLabels = {
  EASY: "Easy",
  DIFFICULT: "Difficult",
  FUN: "Fun",
  INTERESTING: "Interesting",
  LOGICAL: "Logical",
  CONFUSING: "Confusing",
  THOUGHT_PROVOKING: "Thought-provoking",
};
const tagValues = Object.keys(tagLabels);

const ResponseExperienceFeedback = ({
  targetType,
  targetId,
  compact = false,
}) => {
  const queryClient = useQueryClient();
  const { isReadOnly } = useViewingAs();
  const [tags, setTags] = useState([]);
  const feedbackQuery = useQuery({
    queryKey: [
      QUERY_KEYS.SCHOOL.RESPONSE_FEEDBACK,
      targetType,
      targetId,
    ],
    queryFn: () => getOwnResponseFeedback({ targetType, targetId }),
    enabled: Boolean(targetId),
    retry: false,
  });
  useEffect(() => {
    if (feedbackQuery.data?.tags) setTags(feedbackQuery.data.tags);
  }, [feedbackQuery.data?.tags]);
  const mutation = useMutation({
    mutationFn: () => saveResponseFeedback({ targetType, targetId, tags }),
    onSuccess: (feedback) => {
      queryClient.setQueryData(
        [QUERY_KEYS.SCHOOL.RESPONSE_FEEDBACK, targetType, targetId],
        feedback,
      );
    },
  });

  const toggle = (tag) => {
    mutation.reset();
    setTags((current) => {
      if (current.includes(tag)) return current.filter((value) => value !== tag);
      if (current.length >= 3) return current;
      if (tag === "EASY") return [...current.filter((value) => value !== "DIFFICULT"), tag];
      if (tag === "DIFFICULT") return [...current.filter((value) => value !== "EASY"), tag];
      return [...current, tag];
    });
  };

  return (
    <aside
      className={`rounded-xl border border-violet-200 bg-violet-50 ${
        compact ? "p-3" : "p-4"
      }`}
    >
      <div className="flex items-start gap-2">
        <MessageCircleHeart className="mt-0.5 size-4 shrink-0 text-violet-700" />
        <div>
          <p className="text-sm font-semibold text-violet-950">
            How did this feel?
          </p>
          <p className="text-xs leading-5 text-violet-800">
            Choose up to three. This helps teachers improve future activities;
            it does not affect your score.
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {tagValues.map((tag) => {
          const selected = tags.includes(tag);
          return (
            <Button
              key={tag}
              type="button"
              size="sm"
              variant={selected ? "default" : "outline"}
              aria-pressed={selected}
              disabled={isReadOnly || mutation.isPending}
              onClick={() => toggle(tag)}
            >
              {selected ? <Check aria-hidden="true" /> : null}
              {tagLabels[tag]}
            </Button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Button
          type="button"
          size="sm"
          disabled={isReadOnly || !tags.length || mutation.isPending}
          onClick={() => mutation.mutate()}
        >
          {mutation.isPending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          {feedbackQuery.data ? "Update feedback" : "Save feedback"}
        </Button>
        {mutation.isSuccess ? (
          <span className="text-xs font-medium text-violet-800">Saved</span>
        ) : null}
        {mutation.isError ? (
          <span className="text-xs text-red-700">
            Feedback could not be saved.
          </span>
        ) : null}
        {isReadOnly ? (
          <span className="text-xs text-violet-800">
            Feedback is read-only in preview mode.
          </span>
        ) : null}
      </div>
    </aside>
  );
};

ResponseExperienceFeedback.propTypes = {
  targetType: PropTypes.oneOf([
    "SPARK_RESPONSE",
    "QUIZ_QUESTION",
    "LEARNING_ACTIVITY",
  ]).isRequired,
  targetId: PropTypes.string.isRequired,
  compact: PropTypes.bool,
};

export default ResponseExperienceFeedback;
