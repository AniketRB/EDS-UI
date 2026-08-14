import { PERMISSIONS } from "../../../../../utils/permissions.constants.js";
import {
  tenantWallConsentFiltersSchema,
  tenantWallConsentSchema,
  tenantWallContentTypes,
  tenantWallPostFiltersSchema,
  tenantWallPostSchema,
  tenantWallRevisionSchema,
  tenantWallReviewSchema,
  tenantWallSourceTypes,
} from "../schemas/tenantWall.schemas.js";

export const tenantWallContentTypeLabels = Object.freeze({
  SPARK_PICK: "Locked Spark selection",
  ECHO_HIGHLIGHT: "School Echo highlight",
  ASK_A_RESPONSE: "Spark response",
  ADMIN_POST: "Administrator post",
  TEACHER_POST: "Teacher post",
  PHOTO_GALLERY: "Photo gallery",
  ACHIEVEMENT: "Verified achievement",
});

export const tenantWallStatusLabels = Object.freeze({
  PENDING_REVIEW: "Awaiting administrator review",
  REQUESTED_CHANGES: "Changes requested",
  DECLINED: "Declined",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
});

const allowedStaffKinds = new Set(["TEACHER", "PRINCIPAL", "SCHOOL_ADMIN"]);
const sourceBackedTypes = new Set(tenantWallSourceTypes);

export const getTenantWallFeature = (context, key = "schoolWall.enabled") =>
  context?.features?.find((feature) => feature.key === key) ?? null;

export const hasTenantWallScope = (context, scope) =>
  getTenantWallFeature(
    context,
    scope === "CLASS" ? "classWall.enabled" : "schoolWall.enabled",
  )?.enabled === true;

export const hasTenantWallAuthority = (context) => {
  if (
    !allowedStaffKinds.has(context?.user?.kind) ||
    (!hasTenantWallScope(context, "CLASS") &&
      !hasTenantWallScope(context, "SCHOOL")) ||
    !Array.isArray(context?.permissions)
  ) {
    return false;
  }
  return context.user.kind === "TEACHER"
    ? context.permissions.includes(PERMISSIONS.SUBMIT_TENANT_WALL)
    : context.permissions.includes(PERMISSIONS.MANAGE_TENANT_WALL);
};

export const isTenantWallTeacher = (context) =>
  hasTenantWallAuthority(context) && context?.user?.kind === "TEACHER";

export const isTenantWallAdmin = (context) =>
  hasTenantWallAuthority(context) &&
  ["PRINCIPAL", "SCHOOL_ADMIN"].includes(context?.user?.kind);

export const getTenantWallMappedClasses = (classes = []) =>
  classes.filter((classSection) => Boolean(classSection?.id));

export const getTenantWallClassTeacherClasses = (classes = []) =>
  classes.filter(
    (classSection) =>
      Array.isArray(classSection?.roles) &&
      classSection.roles.includes("CLASS_TEACHER"),
  );

export const canEnterTenantWall = (
  context,
  mappedClasses,
  teachingResolved,
) => {
  if (isTenantWallAdmin(context)) return true;
  return (
    isTenantWallTeacher(context) && teachingResolved && mappedClasses.length > 0
  );
};

const hasPermission = (context, permission) =>
  context?.permissions?.includes(permission) === true;
const hasEnabledFeature = (context, key) =>
  context?.features?.some(
    (feature) => feature.key === key && feature.enabled === true,
  ) === true;

export const getTenantWallAvailableContentTypes = (
  context,
  { classTeacherClasses = [] } = {},
) => {
  if (isTenantWallAdmin(context)) {
    return [
      "ADMIN_POST",
      "PHOTO_GALLERY",
      ...(hasPermission(context, PERMISSIONS.MODERATE_TENANT_ECHO) &&
      hasEnabledFeature(context, "echo.enabled")
        ? ["ECHO_HIGHLIGHT"]
        : []),
    ];
  }
  if (!isTenantWallTeacher(context)) return [];
  const sparkAvailable =
    hasPermission(context, PERMISSIONS.MODERATE_TENANT_SPARK) &&
    hasEnabledFeature(context, "spark.enabled");
  return [
    "TEACHER_POST",
    "PHOTO_GALLERY",
    ...(sparkAvailable ? ["ASK_A_RESPONSE"] : []),
    ...(sparkAvailable && classTeacherClasses.length ? ["SPARK_PICK"] : []),
    ...(hasPermission(context, PERMISSIONS.VERIFY_TENANT_ACHIEVEMENTS) &&
    classTeacherClasses.length
      ? ["ACHIEVEMENT"]
      : []),
  ];
};

export const getTenantWallPostDefaults = (contentTypes, admin = false) => ({
  scope: admin ? "SCHOOL" : "CLASS",
  contentType: contentTypes[0] ?? "TEACHER_POST",
  title: "",
  body: "",
  media: [],
  sourceId: "",
  studentUserIds: [],
  classSectionId: "",
  sourceWeekStart: "",
  pinExpiry: "",
});

export const isTenantWallSourceBacked = (contentType) =>
  sourceBackedTypes.has(contentType);

const normalizeBody = (value) => {
  const normalized = String(value ?? "").trim();
  return normalized || null;
};
const normalizeMedia = (media) =>
  media.map((item) => ({
    assetId: item.assetId,
    alt: item.alt.trim(),
  }));

export const buildTenantWallPostPayload = (
  values,
  context,
  { classTeacherClasses = [] } = {},
) => {
  const parsed = tenantWallPostSchema.parse(values);
  const allowed = getTenantWallAvailableContentTypes(context, {
    classTeacherClasses,
  });
  if (!allowed.includes(parsed.contentType)) {
    throw new Error("This School Wall content type is unavailable.");
  }
  const sourceBacked = isTenantWallSourceBacked(parsed.contentType);
  return {
    post: {
      scope: parsed.scope,
      classSectionId: parsed.scope === "CLASS" ? parsed.classSectionId : null,
      contentType: parsed.contentType,
      title: parsed.title || null,
      body: normalizeBody(parsed.body),
      media: normalizeMedia(parsed.media),
      ...(sourceBacked ? { sourceId: parsed.sourceId } : {}),
      ...(!sourceBacked && parsed.studentUserIds.length
        ? { studentUserIds: parsed.studentUserIds }
        : {}),
      ...(parsed.pinExpiry
        ? { pinExpiry: new Date(parsed.pinExpiry).toISOString() }
        : {}),
    },
  };
};

export const getTenantWallPostFingerprint = (payload) =>
  JSON.stringify(payload.post);

export const buildTenantWallPostSearchParams = (filters) => {
  const parsed = tenantWallPostFiltersSchema.parse({
    status: filters.status,
    scope: filters.scope,
    classSectionId: filters.classSectionId,
    contentType: filters.contentType,
  });
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    status: parsed.status,
    scope: parsed.scope,
  });
  if (parsed.classSectionId)
    params.set("classSectionId", parsed.classSectionId);
  if (parsed.contentType) params.set("contentType", parsed.contentType);
  return params.toString();
};

export const buildTenantWallRevisionPayload = (values, post) => {
  const parsed = tenantWallRevisionSchema.parse(values);
  const nextBody = normalizeBody(parsed.body);
  const nextMedia = normalizeMedia(parsed.media);
  const currentMedia = normalizeMedia(post.media ?? []);
  const payload = {};
  if (parsed.title !== post.title) payload.title = parsed.title;
  if (nextBody !== (post.body ?? null)) payload.body = nextBody;
  if (JSON.stringify(nextMedia) !== JSON.stringify(currentMedia)) {
    payload.media = nextMedia;
  }
  if (!Object.keys(payload).length) {
    throw new Error("Change at least one requested field before resubmitting.");
  }
  return { post: payload };
};

export const buildTenantWallReviewPayload = (values) => {
  const parsed = tenantWallReviewSchema.parse(values);
  return parsed.action === "APPROVE"
    ? { review: { action: "APPROVE" } }
    : { review: { action: parsed.action, note: parsed.note } };
};

export const buildTenantWallConsentPayload = (values) => {
  const parsed = tenantWallConsentSchema.parse(values);
  return {
    consent: {
      studentUserId: parsed.studentUserId,
      guardianName: parsed.guardianName,
      ...(parsed.evidenceAssetId
        ? { evidenceAssetId: parsed.evidenceAssetId }
        : {}),
      grantedAt: new Date(parsed.grantedAt).toISOString(),
      ...(parsed.expiresAt
        ? { expiresAt: new Date(parsed.expiresAt).toISOString() }
        : {}),
    },
  };
};

export const buildTenantWallConsentSearchParams = (filters) => {
  const parsed = tenantWallConsentFiltersSchema.parse({
    currentOnly: filters.currentOnly,
    studentUserId: filters.studentUserId,
  });
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(filters.limit),
    currentOnly: String(parsed.currentOnly),
  });
  if (parsed.studentUserId) params.set("studentUserId", parsed.studentUserId);
  return params.toString();
};

export const getTenantWallSafeUrl = (value) => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
};

export const projectTenantWallPost = (post) => ({
  id: post?.id,
  authorUserId: post?.authorUserId,
  scope: post?.scope ?? "SCHOOL",
  classSection: post?.classSection
    ? {
        id: post.classSection.id,
        displayName: post.classSection.displayName,
      }
    : null,
  contentType: post?.contentType,
  title: String(post?.title ?? ""),
  body: post?.body ?? null,
  media: (Array.isArray(post?.media) ? post.media : [])
    .map((item) => ({
      assetId: item?.assetId,
      url: getTenantWallSafeUrl(item?.url),
      alt: String(item?.alt ?? ""),
    }))
    .filter((item) => item.url && item.alt),
  status: post?.status ?? "UNKNOWN",
  public: Boolean(post?.public),
  consentFlag: Boolean(post?.consentFlag),
  reviewDeadlineAt: post?.reviewDeadlineAt ?? null,
  pinExpiry: post?.pinExpiry ?? null,
  publishedAt: post?.publishedAt ?? null,
  archivedAt: post?.archivedAt ?? null,
  createdAt: post?.createdAt ?? null,
  updatedAt: post?.updatedAt ?? null,
  sourceType: post?.sourceType ?? null,
  author: post?.author
    ? { userId: post.author.id, fullName: post.author.fullName, kind: post.author.kind }
    : null,
  students: (Array.isArray(post?.students) ? post.students : []).map(
    (student) => ({
      userId: student?.user?.id ?? null,
      kind: "STUDENT",
      fullName: student?.user?.fullName || "School student",
      admissionNo: student?.admissionNo ?? null,
      avatarUrl: getTenantWallSafeUrl(student?.user?.avatarUrl),
    }),
  ),
  reviews: (Array.isArray(post?.reviews) ? post.reviews : []).map((review) => ({
    action: review.action,
    note: review.note ?? null,
    reviewedAt: review.reviewedAt,
    reviewer: review.reviewer
      ? { userId: review.reviewer.id, fullName: review.reviewer.fullName, kind: review.reviewer.kind }
      : null,
  })),
});

export const projectTenantWallConsent = (consent) => ({
  id: consent?.id,
  guardianName: String(consent?.guardianName ?? ""),
  evidenceUrl: getTenantWallSafeUrl(consent?.evidenceUrl),
  grantedAt: consent?.grantedAt ?? null,
  expiresAt: consent?.expiresAt ?? null,
  isCurrent: Boolean(consent?.isCurrent),
  revokedAt: consent?.revokedAt ?? null,
  createdAt: consent?.createdAt ?? null,
  studentUserId: consent?.student?.user?.id,
  student: {
    userId: consent?.student?.user?.id ?? null,
    kind: "STUDENT",
    fullName: consent?.student?.user?.fullName || "School student",
    admissionNo: consent?.student?.admissionNo ?? null,
  },
  recordedBy: consent?.recordedBy
    ? { userId: consent.recordedBy.id, fullName: consent.recordedBy.fullName, kind: consent.recordedBy.kind }
    : null,
});

export const canReviewTenantWallPost = (post, context) =>
  isTenantWallAdmin(context) &&
  hasTenantWallScope(context, post?.scope) &&
  post?.status === "PENDING_REVIEW" &&
  String(post.authorUserId) !== String(context.user.id);

export const canPromoteTenantClassWallPost = (post, context) =>
  isTenantWallAdmin(context) &&
  hasTenantWallScope(context, "CLASS") &&
  hasTenantWallScope(context, "SCHOOL") &&
  post?.scope === "CLASS" &&
  post?.status === "PUBLISHED";

export const isTenantWallSelfReviewBlocked = (post, context) =>
  isTenantWallAdmin(context) &&
  post?.status === "PENDING_REVIEW" &&
  String(post.authorUserId) === String(context.user.id);

export const canReviseTenantWallPost = (post, context) =>
  hasTenantWallAuthority(context) &&
  hasTenantWallScope(context, post?.scope) &&
  post?.status === "REQUESTED_CHANGES" &&
  String(post.authorUserId) === String(context.user.id);

export const buildTenantWallPublicTogglePayload = (enabled) => ({
  school: { publicWallEnabled: Boolean(enabled) },
});

export const getTenantWallPublicPath = (slug) =>
  `/public/wall/${encodeURIComponent(slug)}`;

export const normalizeTenantWallPagination = (pagination, fallback) => ({
  page: Number(pagination?.page ?? fallback.page),
  limit: Number(pagination?.limit ?? fallback.limit),
  total: Number(pagination?.total ?? 0),
  totalPages: Math.max(1, Number(pagination?.totalPages ?? 1)),
  hasNext: Boolean(pagination?.hasNext),
  hasPrevious: Boolean(pagination?.hasPrevious),
});

export const formatTenantWallDateTime = (value, fallback = "Not available") => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const toTenantWallLocalDateTime = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

export const getTenantWallErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "The School Wall request could not be completed.";

export const getTenantWallPostNotice = (result) => ({
  title: result?.idempotentReplay
    ? "Wall submission already saved"
    : result?.post?.status === "PUBLISHED"
      ? "Wall post published"
      : "Wall post submitted for review",
  message:
    result?.post?.status === "PUBLISHED"
      ? "The Principal publication passed the active-consent check."
      : "An independent administrator must complete the review before publication.",
});

export const getTenantWallReviewNotice = (result) => ({
  title: result?.idempotentReplay
    ? "Review outcome already saved"
    : tenantWallStatusLabels[result?.post?.status] || "Review saved",
  message:
    result?.post?.status === "PUBLISHED"
      ? "The consent-backed post is now available through the enabled public feed."
      : "The bounded review outcome was saved and the author will receive the workflow update.",
});

export const getTenantWallConsentNotice = (result) => ({
  title: result?.idempotentReplay
    ? "Consent outcome already saved"
    : result?.consent?.isCurrent
      ? "Publication consent recorded"
      : "Publication consent revoked",
  message: result?.consent?.isCurrent
    ? "The active consent is available to publication review checks."
    : `${Number(result?.archivedPostCount ?? 0)} linked published post${
        Number(result?.archivedPostCount ?? 0) === 1 ? " was" : "s were"
      } archived immediately.`,
});

export const getTenantWallOverdueNotice = (result) => ({
  title: "Wall expiry scan completed",
  message: `${Number(result?.examinedReviewCount ?? 0)} pending reviews and ${Number(result?.examinedPublishedCount ?? 0)} published posts were examined; ${Number(result?.archivedReviewCount ?? 0)} overdue reviews and ${Number(result?.archivedPublishedCount ?? 0)} expired publications were archived.`,
});

export { tenantWallContentTypes };
