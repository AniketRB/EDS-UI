import { QUERY_KEYS } from "../utils/api.constants.js";

const DOMAIN_QUERY_KEYS = Object.freeze({
  school: [
    QUERY_KEYS.TENANT.CONTEXT,
    QUERY_KEYS.TENANT.CONFIGURATION,
    QUERY_KEYS.TENANT.ADMIN_DASHBOARD,
    QUERY_KEYS.TENANT.TEACHER_DASHBOARD,
  ],
  identity: [
    QUERY_KEYS.TENANT.CONTEXT,
    QUERY_KEYS.TENANT.USERS,
    QUERY_KEYS.TENANT.STUDENT_DIRECTORY,
    QUERY_KEYS.TENANT.FACULTY_DIRECTORY,
  ],
  academics: [
    QUERY_KEYS.TENANT.ACADEMIC_SETUP,
    QUERY_KEYS.TENANT.TEACHING_CONTEXT,
    QUERY_KEYS.TENANT.TIMETABLE_PERIODS,
    QUERY_KEYS.TENANT.PLANNER_TIMETABLE,
  ],
  growth: [
    QUERY_KEYS.TENANT.TEACHER_GROWTH_ROOT,
    QUERY_KEYS.TENANT.ADMIN_GROWTH,
    QUERY_KEYS.TENANT.ANOMALIES_ROOT,
  ],
  quizzes: [
    QUERY_KEYS.TENANT.TEACHER_QUIZZES,
    QUERY_KEYS.TENANT.TEACHER_QUIZ_ANALYTICS_ROOT,
  ],
  resources: [
    QUERY_KEYS.TENANT.RESOURCES,
    QUERY_KEYS.TENANT.HOMEWORK_SUBMISSIONS_ROOT,
  ],
  spark: [
    QUERY_KEYS.TENANT.SPARK_PROMPTS,
    QUERY_KEYS.TENANT.SPARK_LIBRARY,
    QUERY_KEYS.TENANT.SPARK_MODERATION,
    QUERY_KEYS.TENANT.SPARK_WALL_SELECTION,
  ],
  echo: [
    QUERY_KEYS.TENANT.ECHO_FEED,
    QUERY_KEYS.TENANT.ECHO_CLASS_FEED,
    QUERY_KEYS.TENANT.ECHO_MODERATION,
    QUERY_KEYS.TENANT.ECHO_SCHOOL_MODERATION,
    QUERY_KEYS.TENANT.NOTIFICATIONS,
  ],
  recognition: [QUERY_KEYS.TENANT.ACHIEVEMENT_VERIFICATION],
  wall: [QUERY_KEYS.TENANT.WALL_POSTS, QUERY_KEYS.TENANT.WALL_CONSENTS],
  communications: [
    QUERY_KEYS.TENANT.NOTIFICATIONS,
    QUERY_KEYS.TENANT.SENT_TEACHER_NOTICES,
    QUERY_KEYS.TENANT.ANNOUNCEMENTS,
  ],
  "work-updates": [QUERY_KEYS.TENANT.WORK_UPDATES],
  planner: [QUERY_KEYS.TENANT.PLANNER, QUERY_KEYS.TENANT.PLANNER_TIMETABLE],
  drop: [QUERY_KEYS.TENANT.DROP_SUBMISSIONS],
  media: [QUERY_KEYS.TENANT.MEDIA_VAULT],
  operations: [
    QUERY_KEYS.TENANT.ADMIN_DASHBOARD,
    QUERY_KEYS.TENANT.TEACHER_DASHBOARD,
  ],
});

const DASHBOARD_DOMAINS = new Set([
  "academics",
  "growth",
  "quizzes",
  "resources",
  "spark",
  "echo",
  "recognition",
  "wall",
  "communications",
]);

export const invalidateTenantRealtimeDomains = async (queryClient, domains) => {
  if (domains.has("all")) {
    await queryClient.invalidateQueries({
      type: "all",
      refetchType: "active",
    });
    return;
  }
  const keys = new Map();
  domains.forEach((domain) => {
    (DOMAIN_QUERY_KEYS[domain] ?? []).forEach((queryKey) => {
      keys.set(JSON.stringify(queryKey), queryKey);
    });
    if (DASHBOARD_DOMAINS.has(domain)) {
      keys.set(
        JSON.stringify(QUERY_KEYS.TENANT.ADMIN_DASHBOARD),
        QUERY_KEYS.TENANT.ADMIN_DASHBOARD,
      );
      keys.set(
        JSON.stringify(QUERY_KEYS.TENANT.TEACHER_DASHBOARD),
        QUERY_KEYS.TENANT.TEACHER_DASHBOARD,
      );
    }
  });
  await Promise.all(
    [...keys.values()].map((queryKey) =>
      queryClient.invalidateQueries({
        queryKey,
        type: "all",
        refetchType: "active",
      }),
    ),
  );
};

const ECHO_REALTIME_NOTICES = Object.freeze({
  "echo.moderation.requested.v1": "New Echo awaiting review.",
  "echo.school-approval.requested.v1":
    "A Class Echo is ready for Principal review.",
  "echo.moderation.overdue.v1": "An Echo review is overdue.",
});

export const getTenantRealtimeNotice = (event) =>
  ECHO_REALTIME_NOTICES[event?.eventType] ?? null;
