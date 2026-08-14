import { routes } from "../../../../../utils/app.constants.js";
import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";
import {
  projectTenantGrowthClass,
  projectTenantGrowthStudent,
} from "../../growth/utils/tenantGrowth.utils.js";

export const tenantDashboardModes = Object.freeze({
  TEACHER: "TEACHER",
  ADMIN: "ADMIN",
});

export const getTenantDashboardMode = (context) => {
  if (
    context?.user?.kind === "TEACHER" &&
    context?.permissions?.includes(PERMISSIONS.VIEW_ASSIGNED_GROWTH)
  ) {
    return tenantDashboardModes.TEACHER;
  }
  if (
    ["PRINCIPAL", "SCHOOL_ADMIN"].includes(context?.user?.kind) &&
    context?.permissions?.includes(PERMISSIONS.VIEW_TENANT_ACADEMICS)
  ) {
    return tenantDashboardModes.ADMIN;
  }
  return null;
};

const projectHomeworkTracker = (tracker = {}) => ({
  homeworkCount: Number(tracker.homeworkCount ?? 0),
  assignedStudents: Number(tracker.assignedStudents ?? 0),
  pendingStudents: Number(tracker.pendingStudents ?? 0),
  submissions: {
    ASSIGNED: Number(tracker.submissions?.ASSIGNED ?? 0),
    SUBMITTED: Number(tracker.submissions?.SUBMITTED ?? 0),
    LATE: Number(tracker.submissions?.LATE ?? 0),
    REVIEWED: Number(tracker.submissions?.REVIEWED ?? 0),
  },
});

export const projectTenantTeacherDashboard = (payload = {}) => ({
  scopedStudentCount: Number(payload.scopedStudentCount ?? 0),
  classSummaries: Array.isArray(payload.classSummaries)
    ? payload.classSummaries.map(projectTenantGrowthClass)
    : [],
  homeworkTracker: projectHomeworkTracker(payload.homeworkTracker),
  atRiskStudents: {
    total: Number(payload.atRiskStudents?.total ?? 0),
    items: Array.isArray(payload.atRiskStudents?.items)
      ? payload.atRiskStudents.items.map(projectTenantGrowthStudent)
      : [],
  },
  recentLogs: Array.isArray(payload.recentLogs)
    ? payload.recentLogs.slice(0, 3).map((row) => ({
        id: row.id,
        text: row.text,
        completed: Boolean(row.completed),
        private: Boolean(row.private),
        sharedWithAdmin: Boolean(row.sharedWithAdmin),
        createdAt: row.createdAt,
      }))
    : [],
  pendingEchoCount: Number(payload.pendingEchoCount ?? 0),
  activeQuizCount: Number(payload.activeQuizCount ?? 0),
  quickActions: Array.isArray(payload.quickActions)
    ? payload.quickActions
        .filter((action) =>
          ["CREATE_QUIZ", "MODERATE_SPARK", "ASK_A_RESPONSE"].includes(
            action.key,
          ),
        )
        .map((action) => ({
          key: action.key,
          label: action.label,
          permission: action.permission,
        }))
    : [],
});

export const projectTenantAdminDashboard = (payload = {}) => ({
  summary: {
    activeStudents: Number(payload.summary?.activeStudents ?? 0),
    schoolAverageGrowthScore:
      payload.summary?.schoolAverageGrowthScore === null ||
      payload.summary?.schoolAverageGrowthScore === undefined
        ? null
        : Number(payload.summary.schoolAverageGrowthScore),
    averageDirection: payload.summary?.averageDirection ?? "STEADY",
    atRiskClassCount: Number(payload.summary?.atRiskClassCount ?? 0),
    pendingWallPostCount: Number(payload.summary?.pendingWallPostCount ?? 0),
    openAlertCount: Number(payload.summary?.openAlertCount ?? 0),
  },
  alerts: {
    openCount: Number(payload.alerts?.openCount ?? 0),
    feed: Array.isArray(payload.alerts?.feed)
      ? payload.alerts.feed.map((alert) => ({
          key: alert.key,
          severity: alert.severity,
          label: alert.label,
          count: Number(alert.count ?? 0),
        }))
      : [],
    pendingActions: {
      criticalDrops: Number(payload.alerts?.pendingActions?.criticalDrops ?? 0),
      tierTwoConcerns: Number(
        payload.alerts?.pendingActions?.tierTwoConcerns ?? 0,
      ),
      pendingWallPosts: Number(
        payload.alerts?.pendingActions?.pendingWallPosts ?? 0,
      ),
      achievementAnomalies: Number(
        payload.alerts?.pendingActions?.achievementAnomalies ?? 0,
      ),
      growthAnomalies: Number(
        payload.alerts?.pendingActions?.growthAnomalies ?? 0,
      ),
      echoNominations: Number(
        payload.alerts?.pendingActions?.echoNominations ?? 0,
      ),
    },
  },
  classPerformanceRankings: Array.isArray(payload.classPerformanceRankings)
    ? payload.classPerformanceRankings.map(projectTenantGrowthClass)
    : [],
  growthCycle: payload.growthCycle
    ? {
        id: payload.growthCycle.id,
        cycleNumber: Number(payload.growthCycle.cycleNumber ?? 0),
        startsOn: payload.growthCycle.startsOn,
        endsOn: payload.growthCycle.endsOn,
        status: payload.growthCycle.status,
        lastRecalculatedAt: payload.growthCycle.lastRecalculatedAt ?? null,
        lockedAt: payload.growthCycle.lockedAt ?? null,
        daysElapsed: Number(payload.growthCycle.daysElapsed ?? 0),
        totalDays: Number(payload.growthCycle.totalDays ?? 0),
        canRecalculate: Boolean(payload.growthCycle.canRecalculate),
      }
    : null,
});

export const tenantDashboardQuickActionPath = (key) =>
  ({
    CREATE_QUIZ: routes.TENANT.routes.quizzes.path,
    MODERATE_SPARK: routes.TENANT.routes.spark.path,
    ASK_A_RESPONSE: routes.TENANT.routes.wall.path,
  })[key] ?? null;

export const canRecalculateTenantGrowthCycle = (context, cycle) =>
  ["PRINCIPAL", "SCHOOL_ADMIN"].includes(context?.user?.kind) &&
  context?.permissions?.includes(PERMISSIONS.MANAGE_TENANT_GROWTH) &&
  cycle?.canRecalculate === true;

export const getTenantDashboardErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The school dashboard could not be loaded. Please try again.";
