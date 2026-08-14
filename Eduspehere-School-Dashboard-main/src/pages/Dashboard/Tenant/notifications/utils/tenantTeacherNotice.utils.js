import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";
import { tenantTeacherNoticeFormSchema } from "../schemas/tenantTeacherNotice.schemas.js";

export const tenantTeacherNoticeTargetLabels = Object.freeze({
  WHOLE_CLASS: "Whole class",
  INDIVIDUAL_STUDENTS: "Individual students",
  ALL_MY_CLASSES: "All my classes",
});

export const tenantTeacherNoticeFormDefaults = Object.freeze({
  targetType: "WHOLE_CLASS",
  classSectionId: "",
  studentUserIds: [],
  subject: "",
  urgent: false,
  body: "",
});

export const getCurrentTenantTeachingClasses = (classes) =>
  (Array.isArray(classes) ? classes : []).filter(
    (classSection) =>
      classSection?.isActive !== false &&
      classSection?.academicYear?.isCurrent === true,
  );

export const hasTenantTeacherNoticeComposeAccess = (tenantContext) =>
  tenantContext?.user?.kind === "TEACHER" &&
  Array.isArray(tenantContext?.permissions) &&
  tenantContext.permissions.includes(PERMISSIONS.COMPOSE_TENANT_NOTIFICATIONS);

export const canComposeTenantTeacherNotice = (
  tenantContext,
  viewingAsReadOnly = false,
) => hasTenantTeacherNoticeComposeAccess(tenantContext) && !viewingAsReadOnly;

export const buildTenantTeacherNoticePayload = (values) => {
  const parsed = tenantTeacherNoticeFormSchema.parse(values);
  return {
    notice: {
      targetType: parsed.targetType,
      ...(parsed.classSectionId
        ? { classSectionId: parsed.classSectionId }
        : {}),
      studentUserIds:
        parsed.targetType === "INDIVIDUAL_STUDENTS"
          ? [...parsed.studentUserIds].sort()
          : [],
      subject: parsed.subject,
      urgent: parsed.urgent,
      body: parsed.body,
    },
  };
};

export const getTenantTeacherNoticeFingerprint = (payload) =>
  JSON.stringify({
    ...payload.notice,
    classSectionId: payload.notice.classSectionId ?? null,
    studentUserIds: [...(payload.notice.studentUserIds ?? [])].sort(),
  });

export const getTenantTeacherNoticeErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The teacher notice could not be sent.";

export const getTenantTeacherNoticeCreatedNotice = (result) => {
  const count = Number(result?.notice?.recipientCount ?? 0);
  return {
    title: result?.idempotentReplay ? "Notice already sent" : "Notice sent",
    message: `${count} current student${count === 1 ? "" : "s"} received this notification.`,
  };
};
