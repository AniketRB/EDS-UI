import {
  Bell,
  BookOpen,
  BrainCircuit,
  FileText,
  FolderOpen,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  Target,
  UserRound,
} from "lucide-react";
import { getCapabilityState } from "./school-context.js";

export const routes = Object.freeze({
  CORE: Object.freeze({
    path: "/",
    DASHBOARD: "/dashboard",
    NO_MATCH: "*",
    FORBIDDEN: "/forbidden",
  }),
  AUTH: Object.freeze({
    LOGIN: "/login",
    FORGOT_PASSWORD: "/forgot-password",
    RESET_PASSWORD: "/reset-password",
    VERIFY_RECOVERY_EMAIL: "/verify-recovery-email",
  }),
  DASHBOARD: Object.freeze({
    title: "Dashboard",
    routeKey: "dashboard",
    path: "/dashboard",
    url: "/dashboard/home",
    icon: LayoutDashboard,
    routes: Object.freeze({
      home: Object.freeze({
        path: "/dashboard/home",
        routeKey: "home",
      }),
    }),
  }),
  NOTIFICATIONS: Object.freeze({
    title: "Notifications",
    routeKey: "notifications",
    path: "/dashboard/notifications",
    url: "/dashboard/notifications",
    icon: Bell,
  }),
  PROFILE: Object.freeze({
    title: "My profile",
    routeKey: "profile",
    path: "/dashboard/profile",
    url: "/dashboard/profile",
    icon: UserRound,
  }),
  PUBLIC_DROP: Object.freeze({
    path: "/drop/:schoolSlug",
    receiptPath: "/drop/:schoolSlug/receipts/:submissionId",
    getPath: (schoolSlug) => `/drop/${encodeURIComponent(schoolSlug)}`,
    getReceiptPath: (schoolSlug, submissionId) =>
      `/drop/${encodeURIComponent(schoolSlug)}/receipts/${encodeURIComponent(
        submissionId,
      )}`,
  }),
  PUBLIC_WALL: Object.freeze({
    path: "/wall/:schoolSlug",
    getPath: (schoolSlug) => `/wall/${encodeURIComponent(schoolSlug)}`,
  }),
  FEATURES: Object.freeze({
    GROWTH: Object.freeze({
      title: "Growth",
      routeKey: "growth",
      path: "/dashboard/growth",
      url: "/dashboard/growth",
      icon: Target,
    }),
    SPARK: Object.freeze({
      title: "Spark",
      routeKey: "spark",
      path: "/dashboard/spark",
      url: "/dashboard/spark",
      icon: BrainCircuit,
    }),
    ECHO: Object.freeze({
      title: "Echo",
      routeKey: "echo",
      path: "/dashboard/echo",
      url: "/dashboard/echo",
      icon: BookOpen,
    }),
    DROP: Object.freeze({
      title: "The Drop",
      routeKey: "drop",
      path: "/dashboard/drop",
      url: "/dashboard/drop",
      icon: HelpCircle,
    }),
    WALLS: Object.freeze({
      title: "Walls",
      routeKey: "walls",
      path: "/dashboard/walls",
      url: "/dashboard/walls",
      icon: FolderOpen,
    }),
    QUIZZES: Object.freeze({
      title: "Quizzes",
      routeKey: "quizzes",
      path: "/dashboard/quizzes",
      url: "/dashboard/quizzes",
      icon: ListChecks,
      attemptPath: "/dashboard/quizzes/:quizId/attempt",
      resultPath: "/dashboard/quizzes/:quizId/result",
      getAttemptPath: (quizId) =>
        `/dashboard/quizzes/${encodeURIComponent(quizId)}/attempt`,
      getResultPath: (quizId) =>
        `/dashboard/quizzes/${encodeURIComponent(quizId)}/result`,
    }),
    RESOURCES: Object.freeze({
      title: "Learning activities",
      routeKey: "resources",
      path: "/dashboard/resources",
      url: "/dashboard/resources",
      icon: FileText,
    }),
  }),
  STALE: Object.freeze({
    PORTFOLIO: "/dashboard/portfolio",
    PORTFOLIO_GROWTH: "/dashboard/portfolio/growth-timeline",
    ENGAGEMENT: "/dashboard/engagement",
    CAMPUS_WALL: "/dashboard/engagement/campus-wall",
    QUIZ: "/dashboard/quiz",
    SURVEYS: "/dashboard/surveys",
    SUPPORT: "/dashboard/support",
  }),
});

export const MVP_CAPABILITY_KEYS = Object.freeze([
  "profile",
  "growth",
  "spark",
  "echo",
  "walls",
  "quizzes",
  "resources",
  "notifications",
  "drop",
]);

const featureNavigation = Object.freeze([
  ["profile", routes.PROFILE],
  ["growth", routes.FEATURES.GROWTH],
  ["spark", routes.FEATURES.SPARK],
  ["echo", routes.FEATURES.ECHO],
  ["walls", routes.FEATURES.WALLS],
  ["quizzes", routes.FEATURES.QUIZZES],
  ["resources", routes.FEATURES.RESOURCES],
  ["notifications", routes.NOTIFICATIONS],
  ["drop", routes.FEATURES.DROP],
]);

export const getMainNavigation = (schoolContext) => [
  routes.DASHBOARD,
  ...featureNavigation
    .filter(
      ([capabilityKey]) =>
        getCapabilityState(schoolContext, capabilityKey).available,
    )
    .map(([, navigation]) => navigation),
];
