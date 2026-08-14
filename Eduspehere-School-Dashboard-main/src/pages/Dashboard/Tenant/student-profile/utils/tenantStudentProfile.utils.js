const textOrNull = (value) =>
  typeof value === "string" && value.trim() ? value.trim() : null;

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const list = (value) => (Array.isArray(value) ? value : []);

export const formatStudentProfileDate = (value, fallback = "Not recorded") => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
    date,
  );
};

export const formatStudentProfileDateTime = (
  value,
  fallback = "Not recorded",
) => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

export const formatStudentProfileScore = (value) => {
  const score = numberOrNull(value);
  return score === null ? "Not calculated" : score.toFixed(2);
};

export const normalizeTenantStudentProfile = (value = {}) => {
  const student = value.student ?? {};
  const growth = value.growth ?? {};
  const engagement = value.engagement ?? {};
  const academics = value.academics ?? {};
  const access = value.access ?? {};
  return {
    student: {
      id: textOrNull(student.id),
      userId: textOrNull(student.userId),
      fullName: textOrNull(student.fullName) || "School student",
      avatarUrl: textOrNull(student.avatarUrl),
      status: textOrNull(student.status) || "UNKNOWN",
      studentCode: textOrNull(student.studentCode),
      admissionNo: textOrNull(student.admissionNo),
      rollNo: textOrNull(student.rollNo),
      gender: textOrNull(student.gender),
      dateOfBirth: student.dateOfBirth ?? null,
      aspiration: textOrNull(student.aspiration),
      interests: list(student.interests).filter(
        (item) => typeof item === "string" && item.trim(),
      ),
      accountCreatedAt: student.accountCreatedAt ?? null,
      lastLoginAt: student.lastLoginAt ?? null,
      contact: student.contact
        ? {
            email: textOrNull(student.contact.email),
            phone: textOrNull(student.contact.phone),
            guardianName: textOrNull(student.contact.guardianName),
            guardianPhone: textOrNull(student.contact.guardianPhone),
          }
        : null,
    },
    enrollment: value.enrollment ?? null,
    growth: {
      currentScore: numberOrNull(growth.currentScore),
      currentState: textOrNull(growth.currentState),
      personalBestScore: numberOrNull(growth.personalBestScore),
      accumulatedPoints: Number.isSafeInteger(Number(growth.accumulatedPoints))
        ? Number(growth.accumulatedPoints)
        : 0,
      latest: growth.latest ?? null,
      history: list(growth.history),
    },
    engagement: {
      spark: {
        currentStreak: Math.max(
          0,
          Number(engagement.spark?.currentStreak ?? 0),
        ),
        bestStreak: Math.max(0, Number(engagement.spark?.bestStreak ?? 0)),
        lastParticipationDate: engagement.spark?.lastParticipationDate ?? null,
        goldBadgeEarned: Boolean(engagement.spark?.goldBadgeEarned),
        responseCount: Math.max(
          0,
          Number(engagement.spark?.responseCount ?? 0),
        ),
      },
      echoCount:
        engagement.echoCount === null
          ? null
          : Math.max(0, Number(engagement.echoCount ?? 0)),
      quizAttemptCount: Math.max(0, Number(engagement.quizAttemptCount ?? 0)),
      resourceAcknowledgementCount: Math.max(
        0,
        Number(engagement.resourceAcknowledgementCount ?? 0),
      ),
      homeworkSubmissionCount: Math.max(
        0,
        Number(engagement.homeworkSubmissionCount ?? 0),
      ),
    },
    achievements: list(value.achievements),
    badges: list(value.badges),
    academics: {
      quizAttempts: list(academics.quizAttempts),
      resourceAcknowledgements: list(academics.resourceAcknowledgements),
      homeworkSubmissions: list(academics.homeworkSubmissions),
    },
    observations: list(value.observations),
    safeguarding: value.safeguarding
      ? {
          concerns: list(value.safeguarding.concerns),
          incidents: list(value.safeguarding.incidents),
        }
      : null,
    recentActivity: list(value.recentActivity),
    access: {
      mode: textOrNull(access.mode) || "MAPPED_SUBJECT",
      contactVisible: Boolean(access.contactVisible),
      safeguardingVisible: Boolean(access.safeguardingVisible),
      observationScope: access.observationScope === "SCHOOL" ? "SCHOOL" : "OWN",
    },
    allowedActions: value.allowedActions ?? {},
  };
};
