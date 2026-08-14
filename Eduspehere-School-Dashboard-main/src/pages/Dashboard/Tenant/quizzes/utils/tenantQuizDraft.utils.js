const DRAFT_VERSION = 1;

export const getTenantQuizDraftKey = (tenantContext, quizId) => {
  const schoolId = tenantContext?.school?.id ?? "school";
  const userId = tenantContext?.user?.id ?? "user";
  const base = `edusphere:quiz-draft:${schoolId}:${userId}`;
  return quizId ? `${base}:edit:${quizId}` : base;
};

export const readTenantQuizDraft = (storage, key) => {
  if (!storage || !key) return null;
  try {
    const draft = JSON.parse(storage.getItem(key));
    if (
      draft?.version !== DRAFT_VERSION ||
      !draft.values ||
      typeof draft.values !== "object"
    ) {
      return null;
    }
    return draft;
  } catch {
    return null;
  }
};

export const writeTenantQuizDraft = (storage, key, values, step) => {
  if (!storage || !key) return null;
  const draft = {
    version: DRAFT_VERSION,
    values,
    step,
    savedAt: new Date().toISOString(),
  };
  storage.setItem(key, JSON.stringify(draft));
  return draft;
};

export const clearTenantQuizDraft = (storage, key) => {
  if (!storage || !key) return;
  storage.removeItem(key);
};

export const formatDraftSavedAt = (value) => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "Not saved yet";
  return `Saved ${new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date)}`;
};
