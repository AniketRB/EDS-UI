import { API_ENDPOINTS } from "./api.constants.js";
import { htmlToPlainText } from "./safe-content.js";

export const STUDENT_PROFILE_ACTIVITY_LABELS = Object.freeze({
  QUIZ_ATTEMPTED: "Quiz attempted",
  QUIZ_SCORE: "Quiz result recorded",
  RESOURCE_ACKNOWLEDGED: "Resource acknowledged",
  HOMEWORK_SUBMITTED: "Learning activity response submitted",
  SPARK_ATTEMPTED: "Spark response submitted",
  SPARK_STREAK_BADGE: "Spark Gold milestone earned",
  ECHO_SUBMITTED: "Echo submitted",
  ECHO_ACKNOWLEDGED: "Echo acknowledged privately",
  ECHO_DISCARDED: "Echo submission points reversed",
  ECHO_CLASS_PROMOTED: "Echo promoted to the Class Wall",
  ECHO_SCHOOL_PROMOTED: "Echo promoted to the School Wall",
  ECHO_APPROVED: "Echo published",
  ECHO_REMARKED: "Teacher remarked on an Echo",
  ACHIEVEMENT_VERIFIED: "Achievement verified",
  BADGE_EARNED: "Milestone earned",
});

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SCHOOL_STATUSES = new Set(["ACTIVE", "TRIAL", "SUSPENDED", "ARCHIVED"]);
const USER_STATUSES = new Set([
  "INVITED",
  "ACTIVE",
  "INACTIVE",
  "LOCKED",
  "ARCHIVED",
]);
const BADGE_VISIBILITIES = new Set(["PRIVATE", "SCHOOL", "PUBLIC"]);
const TOP_LEVEL_KEYS = new Set([
  "profile",
  "school",
  "enrollment",
  "growth",
  "spark",
  "activityCounts",
  "achievements",
  "badges",
  "activityTimeline",
]);
const PROFILE_KEYS = new Set([
  "fullName",
  "avatarUrl",
  "email",
  "phone",
  "status",
  "admissionNo",
  "rollNo",
  "dateOfBirth",
  "gender",
  "guardianName",
  "guardianPhone",
  "aspiration",
  "interests",
]);
const SCHOOL_KEYS = new Set(["name", "slug", "logoUrl", "timezone", "status"]);
const ENROLLMENT_KEYS = new Set([
  "rollNo",
  "joinedOn",
  "academicYear",
  "classSection",
]);
const ACADEMIC_YEAR_KEYS = new Set(["name", "startsOn", "endsOn"]);
const CLASS_SECTION_KEYS = new Set(["displayName", "gradeLevel", "section"]);
const GRADE_LEVEL_KEYS = new Set(["name", "gradeNumber"]);
const SECTION_KEYS = new Set(["name"]);
const GROWTH_KEYS = new Set([
  "currentScore",
  "currentState",
  "personalBestScore",
  "accumulatedPoints",
]);
const SPARK_KEYS = new Set([
  "currentStreak",
  "bestStreak",
  "lastParticipationDate",
  "goldBadgeEarned",
  "responseCount",
]);
const ACTIVITY_COUNT_KEYS = new Set([
  "quizAttempts",
  "sparkResponses",
  "echoes",
]);
const ACHIEVEMENT_KEYS = new Set([
  "id",
  "title",
  "category",
  "description",
  "evidenceUrl",
  "verifiedAt",
]);
const BADGE_KEYS = new Set([
  "id",
  "type",
  "label",
  "visibility",
  "permanent",
  "earnedAt",
]);
const TIMELINE_KEYS = new Set([
  "id",
  "type",
  "label",
  "points",
  "scope",
  "growthDimension",
  "occurredAt",
]);

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const asString = (value) => {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized || null;
};

const asPlainText = (value, maximum = 4000) => {
  const normalized = htmlToPlainText(value);
  return normalized && normalized.length <= maximum ? normalized : null;
};

const asNullablePlainText = (value, maximum) => {
  if (value === null) return null;
  return asPlainText(value, maximum);
};

const asUuid = (value) => {
  const normalized = asString(value);
  return normalized && UUID_PATTERN.test(normalized) ? normalized : null;
};

const asDate = (value) => {
  if (value === null || value === undefined) return null;
  const normalized = asString(value);
  return normalized && Number.isFinite(Date.parse(normalized))
    ? normalized
    : null;
};

const asInteger = (value, minimum = 0, maximum = Number.MAX_SAFE_INTEGER) => {
  if (value === null || value === undefined || value === "") return null;
  const normalized = Number(value);
  return Number.isInteger(normalized) &&
    normalized >= minimum &&
    normalized <= maximum
    ? normalized
    : null;
};

const asScore = (value) => {
  if (value === null) return null;
  const normalized = Number(value);
  return Number.isFinite(normalized) && normalized >= 1 && normalized <= 5
    ? normalized
    : null;
};

const asWebUrl = (value) => {
  const normalized = asString(value);
  if (!normalized) return null;
  try {
    const url = new URL(normalized);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? normalized
      : null;
  } catch {
    return null;
  }
};

const asHttpsUrl = (value) => {
  const normalized = asWebUrl(value);
  return normalized?.startsWith("https://") ? normalized : null;
};

const isValidTimeZone = (value) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
};

const assertAllowedKeys = (value, allowed, label) => {
  if (Object.keys(value).some((key) => !allowed.has(key))) {
    throw new Error(`${label} contains an unexpected field`);
  }
};

const isPrivateField = (key) => {
  const normalized = key.replace(/[-_\s]/g, "").toLowerCase();
  return (
    ["schoolid", "studentid", "userid", "sourceid", "sourcetype"].includes(
      normalized,
    ) ||
    /^source.*id$/.test(normalized) ||
    normalized.includes("aggregate") ||
    /^(peer|peers|peerscore|peerresponse|rank|ranking|classrank|classaverage|aggregate)/.test(
      normalized,
    ) ||
    /^(concern|incident|observation|manualadjustment|reversal)/.test(normalized)
  );
};

const assertNoPrivateFields = (value, depth = 0) => {
  if (value === null || value === undefined) return;
  if (depth > 8)
    throw new Error("Student profile response is too deeply nested");
  if (Array.isArray(value)) {
    value.forEach((item) => assertNoPrivateFields(item, depth + 1));
    return;
  }
  if (!isRecord(value)) return;
  for (const [key, nested] of Object.entries(value)) {
    if (isPrivateField(key)) {
      throw new Error(
        "Student profile response contains private comparison data",
      );
    }
    assertNoPrivateFields(nested, depth + 1);
  }
};

const unwrap = (responseValue) => {
  if (!isRecord(responseValue) || responseValue.success !== true) {
    throw new Error(
      asString(responseValue?.message) || "Student profile could not be loaded",
    );
  }
  if (!isRecord(responseValue.data)) {
    throw new Error("Student profile could not be loaded");
  }
  assertNoPrivateFields(responseValue.data);
  assertAllowedKeys(
    responseValue.data,
    TOP_LEVEL_KEYS,
    "Student profile response",
  );
  return responseValue.data;
};

const normalizeProfile = (value) => {
  const profile = isRecord(value) ? value : {};
  assertAllowedKeys(profile, PROFILE_KEYS, "Student identity");
  const fullName = asPlainText(profile.fullName, 160);
  const avatarUrl =
    profile.avatarUrl === null ? null : asWebUrl(profile.avatarUrl);
  const email = profile.email === null ? null : asString(profile.email);
  const phone = asNullablePlainText(profile.phone, 30);
  const status = asString(profile.status);
  const admissionNo = asNullablePlainText(profile.admissionNo, 60);
  const rollNo = asNullablePlainText(profile.rollNo, 40);
  const dateOfBirth =
    profile.dateOfBirth === null ? null : asDate(profile.dateOfBirth);
  const gender = profile.gender === null ? null : asString(profile.gender);
  const guardianName = asNullablePlainText(profile.guardianName, 160);
  const guardianPhone = asNullablePlainText(profile.guardianPhone, 30);
  const aspiration = asNullablePlainText(profile.aspiration, 2000);
  if (
    !fullName ||
    (profile.avatarUrl !== null && !avatarUrl) ||
    (profile.email !== null &&
      (!email || !EMAIL_PATTERN.test(email) || email.length > 160)) ||
    (profile.phone !== null && !phone) ||
    !USER_STATUSES.has(status) ||
    (profile.admissionNo !== null && !admissionNo) ||
    (profile.rollNo !== null && !rollNo) ||
    (profile.dateOfBirth !== null && !dateOfBirth) ||
    (profile.gender != null &&
      !["FEMALE", "MALE", "OTHER", "NOT_DISCLOSED"].includes(gender)) ||
    (profile.guardianName != null && !guardianName) ||
    (profile.guardianPhone != null && !guardianPhone) ||
    (profile.aspiration !== null && !aspiration) ||
    !Array.isArray(profile.interests) ||
    profile.interests.length > 100
  ) {
    throw new Error("Student identity is invalid");
  }
  const interests = profile.interests.map((interest) =>
    asPlainText(interest, 120),
  );
  if (
    interests.some((interest) => !interest) ||
    new Set(interests).size !== interests.length
  ) {
    throw new Error("Student interests are invalid");
  }
  return {
    fullName,
    avatarUrl,
    email,
    phone,
    status,
    admissionNo,
    rollNo,
    dateOfBirth,
    gender,
    guardianName,
    guardianPhone,
    aspiration,
    interests,
  };
};

const normalizeSchool = (value) => {
  const school = isRecord(value) ? value : {};
  assertAllowedKeys(school, SCHOOL_KEYS, "Student school");
  const name = asPlainText(school.name, 160);
  const slug = asString(school.slug);
  const logoUrl = school.logoUrl === null ? null : asWebUrl(school.logoUrl);
  const timezone = asString(school.timezone);
  const status = asString(school.status);
  if (
    !name ||
    !slug ||
    slug.length > 120 ||
    (school.logoUrl !== null && !logoUrl) ||
    !timezone ||
    !isValidTimeZone(timezone) ||
    !SCHOOL_STATUSES.has(status)
  ) {
    throw new Error("Student school is invalid");
  }
  return { name, slug, logoUrl, timezone, status };
};

const normalizeEnrollment = (value) => {
  if (value === null) return null;
  const enrollment = isRecord(value) ? value : {};
  assertAllowedKeys(enrollment, ENROLLMENT_KEYS, "Student enrollment");
  const academicYear = isRecord(enrollment.academicYear)
    ? enrollment.academicYear
    : {};
  const classSection = isRecord(enrollment.classSection)
    ? enrollment.classSection
    : {};
  const gradeLevel = isRecord(classSection.gradeLevel)
    ? classSection.gradeLevel
    : {};
  const section = isRecord(classSection.section) ? classSection.section : {};
  assertAllowedKeys(academicYear, ACADEMIC_YEAR_KEYS, "Student academic year");
  assertAllowedKeys(classSection, CLASS_SECTION_KEYS, "Student class");
  assertAllowedKeys(gradeLevel, GRADE_LEVEL_KEYS, "Student grade");
  assertAllowedKeys(section, SECTION_KEYS, "Student section");
  const rollNo = asNullablePlainText(enrollment.rollNo, 40);
  const joinedOn =
    enrollment.joinedOn === null ? null : asDate(enrollment.joinedOn);
  const academicYearName = asPlainText(academicYear.name, 40);
  const startsOn = asDate(academicYear.startsOn);
  const endsOn = asDate(academicYear.endsOn);
  const displayName = asPlainText(classSection.displayName, 80);
  const gradeName = asPlainText(gradeLevel.name, 80);
  const gradeNumber = asInteger(gradeLevel.gradeNumber, 0, 20);
  const sectionName = asPlainText(section.name, 40);
  if (
    (enrollment.rollNo !== null && !rollNo) ||
    (enrollment.joinedOn !== null && !joinedOn) ||
    !academicYearName ||
    !startsOn ||
    !endsOn ||
    new Date(startsOn) > new Date(endsOn) ||
    !displayName ||
    !gradeName ||
    gradeNumber === null ||
    !sectionName
  ) {
    throw new Error("Student enrollment is invalid");
  }
  return {
    rollNo,
    joinedOn,
    academicYear: { name: academicYearName, startsOn, endsOn },
    classSection: {
      displayName,
      gradeLevel: { name: gradeName, gradeNumber },
      section: { name: sectionName },
    },
  };
};

const normalizeGrowth = (value) => {
  const growth = isRecord(value) ? value : {};
  assertAllowedKeys(growth, GROWTH_KEYS, "Student Growth summary");
  const currentScore = asScore(growth.currentScore);
  const personalBestScore = asScore(growth.personalBestScore);
  const accumulatedPoints = asInteger(
    growth.accumulatedPoints,
    Number.MIN_SAFE_INTEGER,
  );
  const currentState = asNullablePlainText(growth.currentState, 80);
  if (
    (growth.currentScore !== null && currentScore === null) ||
    (growth.personalBestScore !== null && personalBestScore === null) ||
    (growth.currentState !== null && !currentState) ||
    accumulatedPoints === null ||
    (currentScore !== null &&
      personalBestScore !== null &&
      personalBestScore < currentScore)
  ) {
    throw new Error("Student Growth summary is invalid");
  }
  return {
    currentScore,
    currentState,
    personalBestScore,
    accumulatedPoints,
  };
};

const normalizeSpark = (value) => {
  const spark = isRecord(value) ? value : {};
  assertAllowedKeys(spark, SPARK_KEYS, "Student Spark summary");
  const currentStreak = asInteger(spark.currentStreak);
  const bestStreak = asInteger(spark.bestStreak);
  const responseCount = asInteger(spark.responseCount);
  const lastParticipationDate =
    spark.lastParticipationDate === null
      ? null
      : asDate(spark.lastParticipationDate);
  if (
    currentStreak === null ||
    bestStreak === null ||
    responseCount === null ||
    bestStreak < currentStreak ||
    responseCount < currentStreak ||
    (spark.lastParticipationDate !== null && !lastParticipationDate) ||
    typeof spark.goldBadgeEarned !== "boolean"
  ) {
    throw new Error("Student Spark summary is invalid");
  }
  return {
    currentStreak,
    bestStreak,
    lastParticipationDate,
    goldBadgeEarned: spark.goldBadgeEarned,
    responseCount,
  };
};

const normalizeActivityCounts = (value) => {
  const counts = isRecord(value) ? value : {};
  assertAllowedKeys(counts, ACTIVITY_COUNT_KEYS, "Student activity counts");
  const normalized = {
    quizAttempts: asInteger(counts.quizAttempts),
    sparkResponses: asInteger(counts.sparkResponses),
    echoes: asInteger(counts.echoes),
  };
  if (Object.values(normalized).some((count) => count === null)) {
    throw new Error("Student activity counts are invalid");
  }
  return normalized;
};

const normalizeAchievement = (value) => {
  const achievement = isRecord(value) ? value : {};
  assertAllowedKeys(achievement, ACHIEVEMENT_KEYS, "Verified achievement");
  const id = asUuid(achievement.id);
  const title = asPlainText(achievement.title, 180);
  const category = asPlainText(achievement.category, 120);
  const description = asNullablePlainText(achievement.description, 4000);
  const evidenceUrl =
    achievement.evidenceUrl === null
      ? null
      : asHttpsUrl(achievement.evidenceUrl);
  const verifiedAt = asDate(achievement.verifiedAt);
  if (
    !id ||
    !title ||
    !category ||
    (achievement.description !== null && !description) ||
    (achievement.evidenceUrl !== null && !evidenceUrl) ||
    !verifiedAt
  ) {
    throw new Error("Verified achievement is invalid");
  }
  return { id, title, category, description, evidenceUrl, verifiedAt };
};

const normalizeBadge = (value) => {
  const badge = isRecord(value) ? value : {};
  assertAllowedKeys(badge, BADGE_KEYS, "Student badge");
  const id = asUuid(badge.id);
  const type = asPlainText(badge.type, 120);
  const label = asPlainText(badge.label, 160);
  const visibility = asString(badge.visibility);
  const earnedAt = asDate(badge.earnedAt);
  if (
    !id ||
    !type ||
    !label ||
    !BADGE_VISIBILITIES.has(visibility) ||
    typeof badge.permanent !== "boolean" ||
    !earnedAt
  ) {
    throw new Error("Student badge is invalid");
  }
  return { id, type, label, visibility, permanent: badge.permanent, earnedAt };
};

const normalizeTimelineItem = (value) => {
  const item = isRecord(value) ? value : {};
  assertAllowedKeys(item, TIMELINE_KEYS, "Student activity");
  const id = asUuid(item.id);
  const type = asString(item.type);
  const label = asPlainText(item.label, 160);
  const points =
    item.points === undefined ? 0 : asInteger(item.points, -10000, 10000);
  const scope = item.scope === undefined ? label : asPlainText(item.scope, 240);
  const growthDimension =
    item.growthDimension === null || item.growthDimension === undefined
      ? null
      : asPlainText(item.growthDimension, 40);
  const occurredAt = asDate(item.occurredAt);
  if (
    !id ||
    !type ||
    !Object.hasOwn(STUDENT_PROFILE_ACTIVITY_LABELS, type) ||
    label !== STUDENT_PROFILE_ACTIVITY_LABELS[type] ||
    points === null ||
    !scope ||
    (item.growthDimension !== null &&
      item.growthDimension !== undefined &&
      !growthDimension) ||
    !occurredAt
  ) {
    throw new Error("Student activity is invalid");
  }
  return { id, type, label, points, scope, growthDimension, occurredAt };
};

export const normalizeOwnStudentProfileResponse = (responseValue) => {
  const data = unwrap(responseValue);
  if (
    !Array.isArray(data.achievements) ||
    !Array.isArray(data.badges) ||
    !Array.isArray(data.activityTimeline) ||
    data.achievements.length > 100 ||
    data.badges.length > 100 ||
    data.activityTimeline.length > 100
  ) {
    throw new Error("Student profile collections are invalid");
  }
  const spark = normalizeSpark(data.spark);
  const activityCounts = normalizeActivityCounts(data.activityCounts);
  if (activityCounts.sparkResponses !== spark.responseCount) {
    throw new Error("Student Spark activity count is inconsistent");
  }
  return {
    profile: normalizeProfile(data.profile),
    school: normalizeSchool(data.school),
    enrollment: normalizeEnrollment(data.enrollment),
    growth: normalizeGrowth(data.growth),
    spark,
    activityCounts,
    achievements: data.achievements.map(normalizeAchievement),
    badges: data.badges.map(normalizeBadge),
    activityTimeline: data.activityTimeline.map(normalizeTimelineItem),
  };
};

export const buildOwnStudentProfileUrl = (activityLimit = 50) => {
  if (
    !Number.isInteger(activityLimit) ||
    activityLimit < 1 ||
    activityLimit > 100
  ) {
    throw new Error("Student profile activity limit is invalid");
  }
  return `${API_ENDPOINTS.SCHOOL.STUDENT_PROFILE.ME}?${new URLSearchParams({
    activityLimit: String(activityLimit),
  }).toString()}`;
};

export const normalizeOwnStudentProfileUpdateResponse = (responseValue) => {
  if (
    !isRecord(responseValue) ||
    responseValue.success !== true ||
    !isRecord(responseValue.data)
  ) {
    throw new Error(
      asString(responseValue?.message) ||
        "Student profile could not be updated",
    );
  }
  const data = responseValue.data;
  assertAllowedKeys(data, new Set(["profile"]), "Student profile update");
  const profile = isRecord(data.profile) ? data.profile : {};
  assertAllowedKeys(
    profile,
    new Set([
      "phone",
      "gender",
      "dateOfBirth",
      "guardianName",
      "guardianPhone",
      "aspiration",
      "interests",
    ]),
    "Editable student profile",
  );
  const phone = asNullablePlainText(profile.phone, 30);
  const gender = profile.gender === null ? null : asString(profile.gender);
  const dateOfBirth =
    profile.dateOfBirth === null ? null : asDate(profile.dateOfBirth);
  const guardianName = asNullablePlainText(profile.guardianName, 160);
  const guardianPhone = asNullablePlainText(profile.guardianPhone, 30);
  const aspiration = asNullablePlainText(profile.aspiration, 500);
  if (
    (profile.phone !== null && !phone) ||
    (profile.gender !== null &&
      !["FEMALE", "MALE", "OTHER", "NOT_DISCLOSED"].includes(gender)) ||
    (profile.dateOfBirth !== null && !dateOfBirth) ||
    (profile.guardianName !== null && !guardianName) ||
    (profile.guardianPhone !== null && !guardianPhone) ||
    (profile.aspiration !== null && !aspiration) ||
    !Array.isArray(profile.interests) ||
    profile.interests.length > 12
  ) {
    throw new Error("Editable student profile is invalid");
  }
  const interests = profile.interests.map((item) => asPlainText(item, 60));
  if (
    interests.some((item) => !item) ||
    new Set(interests).size !== interests.length
  ) {
    throw new Error("Editable student interests are invalid");
  }
  return {
    phone,
    gender,
    dateOfBirth,
    guardianName,
    guardianPhone,
    aspiration,
    interests,
  };
};
