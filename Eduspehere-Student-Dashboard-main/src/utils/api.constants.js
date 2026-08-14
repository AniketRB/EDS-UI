export const API_ENDPOINTS = Object.freeze({
  AUTH: Object.freeze({
    LOGIN: "/auth/login",
    LOGOUT: "/auth/logout",
    REFRESH_TOKEN: "/auth/refresh-token",
    ME: "/auth/me",
    CHANGE_PASSWORD: "/auth/change-password",
    RECOVERY_EMAIL: "/auth/recovery-email",
    VERIFY_RECOVERY_EMAIL: "/auth/recovery-email/verify",
    FORGOT_PASSWORD: "/auth/forgot-password",
    RESET_PASSWORD: "/auth/reset-password",
  }),
  SCHOOL: Object.freeze({
    VIEWING_AS: Object.freeze({
      END: (sessionId) =>
        `/school/viewing-as/sessions/${encodeURIComponent(sessionId)}/end`,
    }),
    CONTEXT: "/school/context",
    MEDIA_VAULT: "/school/media-vault",
    EVENT_STREAM: "/school/events/stream",
    STUDENT_PROFILE: Object.freeze({
      ME: "/school/student-profile/me",
      RESUME: "/school/student-profile/me/resume",
    }),
    GROWTH: Object.freeze({
      ME: "/school/growth/me",
      MY_POINTS: "/school/growth/me/points",
      MY_OBSERVATIONS: "/school/growth/me/observations",
    }),
    ECHO: Object.freeze({
      INDEX: "/school/echo",
      MINE: "/school/echo/mine",
      FEED: "/school/echo/feed",
      CLASS_FEED: "/school/echo/class-feed",
    }),
    ACHIEVEMENTS: Object.freeze({
      INDEX: "/school/achievements",
      MINE: "/school/achievements/mine",
      CATEGORIES: "/school/achievements/categories",
    }),
    SPARK: Object.freeze({
      TODAY: "/school/spark/today",
      RESPONSES: (promptId) =>
        `/school/spark/prompts/${encodeURIComponent(promptId)}/responses`,
    }),
    NOTIFICATIONS: Object.freeze({
      INDEX: "/school/notifications",
      READ_ALL: "/school/notifications/read-all",
      READ: (recipientId) =>
        `/school/notifications/${encodeURIComponent(recipientId)}/read`,
      ACKNOWLEDGE: (recipientId) =>
        `/school/notifications/${encodeURIComponent(recipientId)}/acknowledge`,
    }),
    QUIZZES: Object.freeze({
      INDEX: "/school/quizzes/student",
      START: (quizId) =>
        `/school/quizzes/student/${encodeURIComponent(quizId)}/start`,
      ANSWER: (quizId, questionId) =>
        `/school/quizzes/student/${encodeURIComponent(
          quizId,
        )}/questions/${encodeURIComponent(questionId)}/answer`,
      SUBMIT: (quizId) =>
        `/school/quizzes/student/${encodeURIComponent(quizId)}/submit`,
      RESULT: (quizId) =>
        `/school/quizzes/student/${encodeURIComponent(quizId)}/result`,
    }),
    RESOURCES: Object.freeze({
      INDEX: "/school/resources",
      ACKNOWLEDGE: (resourceId) =>
        `/school/resources/${encodeURIComponent(resourceId)}/acknowledge`,
      HOMEWORK_SUBMISSION: (resourceId) =>
        `/school/resources/${encodeURIComponent(resourceId)}/homework-submission`,
    }),
    CLASS_WALL: "/school/wall/class-feed",
    SKILLS_MATRIX: "/school/skills-matrix/me",
    RESPONSE_FEEDBACK: Object.freeze({
      INDEX: "/school/response-feedback",
      MINE: "/school/response-feedback/mine",
    }),
  }),
  STUDENT: Object.freeze({
    DROP: Object.freeze({
      SUBMISSIONS: "/student/drop/submissions",
    }),
  }),
  PUBLIC: Object.freeze({
    WALL: (schoolSlug) => `/public/wall/${encodeURIComponent(schoolSlug)}`,
    DROP: Object.freeze({
      CATEGORIES: (schoolSlug) =>
        `/public/drop/${encodeURIComponent(schoolSlug)}/categories`,
      SUBMISSIONS: (schoolSlug) =>
        `/public/drop/${encodeURIComponent(schoolSlug)}/submissions`,
      RECEIPTS: (schoolSlug) =>
        `/public/drop/${encodeURIComponent(schoolSlug)}/receipts`,
      RECEIPT: (schoolSlug, submissionId) =>
        `/public/drop/${encodeURIComponent(schoolSlug)}/receipts/${encodeURIComponent(
          submissionId,
        )}`,
    }),
  }),
});

export const QUERY_KEYS = Object.freeze({
  SCHOOL: Object.freeze({
    CONTEXT: "school.context",
    MEDIA_VAULT: "school.media-vault",
    STUDENT_PROFILE: "school.student-profile",
    GROWTH: "school.growth",
    ECHO: "school.echo",
    ACHIEVEMENTS: "school.achievements",
    ACHIEVEMENT_CATEGORIES: "school.achievement-categories",
    SPARK: "school.spark",
    NOTIFICATIONS: "school.notifications",
    QUIZZES: "school.quizzes",
    RESOURCES: "school.resources",
    WALLS: "school.walls",
    SKILLS_MATRIX: "school.skills-matrix",
    RESPONSE_FEEDBACK: "school.response-feedback",
  }),
  PUBLIC: Object.freeze({
    WALL: "public.wall",
    DROP_CATEGORIES: "public.drop.categories",
    DROP_RECEIPTS: "public.drop.receipts",
    DROP_RECEIPT: "public.drop.receipt",
  }),
});
