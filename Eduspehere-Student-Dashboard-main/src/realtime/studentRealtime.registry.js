import { QUERY_KEYS } from "../utils/api.constants.js";

const DOMAIN_QUERY_KEYS = Object.freeze({
  school: [QUERY_KEYS.SCHOOL.CONTEXT],
  identity: [QUERY_KEYS.SCHOOL.CONTEXT, QUERY_KEYS.SCHOOL.STUDENT_PROFILE],
  academics: [QUERY_KEYS.SCHOOL.CONTEXT, QUERY_KEYS.SCHOOL.STUDENT_PROFILE],
  growth: [QUERY_KEYS.SCHOOL.GROWTH, QUERY_KEYS.SCHOOL.STUDENT_PROFILE],
  quizzes: [QUERY_KEYS.SCHOOL.QUIZZES],
  resources: [QUERY_KEYS.SCHOOL.RESOURCES],
  spark: [QUERY_KEYS.SCHOOL.SPARK],
  echo: [QUERY_KEYS.SCHOOL.ECHO, QUERY_KEYS.SCHOOL.NOTIFICATIONS],
  recognition: [
    QUERY_KEYS.SCHOOL.ACHIEVEMENTS,
    QUERY_KEYS.SCHOOL.STUDENT_PROFILE,
  ],
  wall: [QUERY_KEYS.SCHOOL.WALLS],
  communications: [QUERY_KEYS.SCHOOL.NOTIFICATIONS],
});

export const invalidateStudentRealtimeDomains = async (
  queryClient,
  domains,
) => {
  if (domains.has("all")) {
    await queryClient.invalidateQueries({
      type: "all",
      refetchType: "active",
    });
    return;
  }
  const keys = new Set();
  domains.forEach((domain) => {
    (DOMAIN_QUERY_KEYS[domain] ?? []).forEach((queryKey) => keys.add(queryKey));
  });
  await Promise.all(
    [...keys].map((queryKey) =>
      queryClient.invalidateQueries({
        queryKey: [queryKey],
        type: "all",
        refetchType: "active",
      }),
    ),
  );
};

export const getStudentRealtimeNotice = (event) =>
  event?.eventType === "echo.student-status.changed.v1"
    ? "Your Echo has a new update."
    : null;
