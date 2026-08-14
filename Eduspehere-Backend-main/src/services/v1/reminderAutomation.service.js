import { formatInTimeZone } from 'date-fns-tz';
import { prisma } from '@/config/app.config.js';
import { getConfigDefinition } from '@/config/edusphere/config.registry.js';
import {
  ANNOUNCEMENT_ACK_REMINDER_STAGES,
  ANNOUNCEMENT_SOURCE_TYPE,
  announcementAckReminderLockKey,
  announcementAckReminderStage,
} from '@/domain/notifications/announcementAckReminder.js';
import { REMINDER_AUTOMATION_CONFIG } from '@/utils/constants/app.constant.js';
import { RESPONSE_ACTIVITY_TYPES } from '@/domain/resources/activityPolicy.js';
import { buildNotificationAudience } from '@/domain/notifications/notificationAudience.js';

const QUIZ_REMINDER_SOURCE = 'QUIZ_REMINDER';
const QUIZ_OPENING_REMINDER_SOURCE = 'QUIZ_OPENING_REMINDER';
const RESOURCE_REMINDER_SOURCE = 'RESOURCE_REMINDER';
const SPARK_STREAK_RISK_SOURCE = 'SPARK_STREAK_RISK';
const ACTIVE_SCHOOL_STATUSES = ['ACTIVE', 'TRIAL'];
const MINUTE_MS = 60 * 1000;

export const SPARK_STREAK_RISK_NOTIFICATION = Object.freeze({
  category: 'SPARK_ECHO',
  title: 'Spark streak at risk',
  body: 'Today’s Spark prompt is still waiting. Respond before the deadline to keep your participation streak going.',
  urgent: true,
});

export const ANNOUNCEMENT_ACK_REMINDER_NOTIFICATION = Object.freeze({
  category: 'SCHOOL_NOTICE',
  title: 'Urgent notice acknowledgement reminder',
  body: 'An urgent school notice is still awaiting your acknowledgement. Open the original notice and acknowledge it.',
  urgent: true,
});

export const isSparkStreakRiskEvening = (now, timeZone) => {
  try {
    const localHour = Number(formatInTimeZone(now, timeZone, 'H'));
    return (
      Number.isInteger(localHour) &&
      localHour >= REMINDER_AUTOMATION_CONFIG.SPARK_STREAK_RISK_EVENING_START_HOUR
    );
  } catch {
    return false;
  }
};

const existingReminder = (tx, schoolId, sourceType, sourceId) =>
  tx.notification.findFirst({
    where: { schoolId, sourceType, sourceId },
    select: { id: true, audienceSize: true, _count: { select: { recipients: true } } },
  });

const replayResult = (notification) => ({
  outcome: 'REPLAY',
  notificationId: notification.id,
  recipientCount: notification.audienceSize || notification._count.recipients,
  idempotentReplay: true,
});

const safeConfigNumber = async (tx, schoolId, key) => {
  const definition = getConfigDefinition(key);
  const [schoolRow, platformRow] = await Promise.all([
    tx.configValue.findFirst({ where: { schoolId, key }, select: { value: true } }),
    tx.configValue.findFirst({ where: { schoolId: null, key }, select: { value: true } }),
  ]);
  const configured = Number(schoolRow?.value ?? platformRow?.value ?? definition?.defaultValue);
  const fallback = Number(definition?.defaultValue);
  return Number.isFinite(configured) ? configured : fallback;
};

const safeStudentIds = (schoolId, enrollments) => [
  ...new Set(
    enrollments
      .filter(
        ({ student }) =>
          student.schoolId === schoolId &&
          student.user.schoolId === schoolId &&
          student.user.kind === 'STUDENT' &&
          student.user.status === 'ACTIVE',
      )
      .map(({ studentId }) => studentId),
  ),
];

const createSystemAudit = (
  tx,
  { schoolId, entityType, entityId, after, source, action = 'CREATE' },
) =>
  tx.auditLog.create({
    data: {
      schoolId,
      actorUserId: null,
      action,
      entityType,
      entityId,
      after,
      metadata: { source },
    },
  });

const eligibleSchools = ({ schoolId = null, quizFeatureRequired = false } = {}) =>
  prisma.school.findMany({
    where: {
      ...(schoolId ? { id: schoolId } : {}),
      status: { in: ACTIVE_SCHOOL_STATUSES },
      ...(quizFeatureRequired
        ? { featureFlags: { some: { key: 'quiz.enabled', enabled: true } } }
        : {}),
    },
    orderBy: { id: 'asc' },
    select: { id: true },
  });

const eligibleSparkSchools = (schoolId = null) =>
  prisma.school.findMany({
    where: {
      ...(schoolId ? { id: schoolId } : {}),
      status: { in: ACTIVE_SCHOOL_STATUSES },
      featureFlags: { some: { key: 'spark.enabled', enabled: true } },
    },
    orderBy: { id: 'asc' },
    select: { id: true, timezone: true },
  });

const boundedCandidateLimit = (value) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return REMINDER_AUTOMATION_CONFIG.DEFAULT_CANDIDATE_LIMIT;
  }
  return Math.min(parsed, REMINDER_AUTOMATION_CONFIG.MAX_CANDIDATE_LIMIT);
};

const quizCandidateIds = async (schoolId, now, candidateLimit) => {
  const reminderWindowEnd = new Date(
    now.getTime() + REMINDER_AUTOMATION_CONFIG.QUIZ_DEADLINE_WINDOW_MS,
  );
  return prisma.$queryRaw`
    SELECT q."id"
    FROM "quizzes" q
    INNER JOIN "class_sections" cs
      ON cs."id" = q."classSectionId" AND cs."schoolId" = q."schoolId"
    LEFT JOIN "notifications" n
      ON n."schoolId" = q."schoolId"
      AND n."sourceType" = ${QUIZ_REMINDER_SOURCE}
      AND n."sourceId" = q."id"
    WHERE q."schoolId" = ${schoolId}::uuid
      AND q."status" = 'PUBLISHED'
      AND q."archivedAt" IS NULL
      AND cs."isActive" = TRUE
      AND (q."availableFrom" IS NULL OR q."availableFrom" <= ${now})
      AND q."deadline" > ${now}
      AND q."deadline" <= ${reminderWindowEnd}
      AND n."id" IS NULL
      AND EXISTS (
        SELECT 1
        FROM "student_enrollments" se
        INNER JOIN "student_profiles" sp ON sp."id" = se."studentId"
        INNER JOIN "users" u ON u."id" = sp."userId"
        WHERE se."classSectionId" = q."classSectionId"
          AND se."isCurrent" = TRUE
          AND sp."schoolId" = q."schoolId"
          AND u."schoolId" = q."schoolId"
          AND u."kind" = 'STUDENT'
          AND u."status" = 'ACTIVE'
          AND NOT EXISTS (
            SELECT 1
            FROM "quiz_attempts" qa
            WHERE qa."quizId" = q."id"
              AND qa."studentId" = se."studentId"
              AND qa."status" IN ('SUBMITTED', 'AUTO_SCORED')
          )
      )
    ORDER BY q."deadline" ASC, q."id" ASC
    LIMIT ${candidateLimit}
  `;
};

const quizOpeningCandidateIds = (schoolId, now, windowMinutes, candidateLimit) => {
  const windowEnd = new Date(now.getTime() + windowMinutes * MINUTE_MS);
  return prisma.$queryRaw`
    SELECT q."id"
    FROM "quizzes" q
    INNER JOIN "class_sections" cs
      ON cs."id" = q."classSectionId" AND cs."schoolId" = q."schoolId"
    LEFT JOIN "notifications" n
      ON n."schoolId" = q."schoolId"
      AND n."sourceType" = ${QUIZ_OPENING_REMINDER_SOURCE}
      AND n."sourceId" = q."id"
    WHERE q."schoolId" = ${schoolId}::uuid
      AND q."status" = 'PUBLISHED'
      AND q."archivedAt" IS NULL
      AND cs."isActive" = TRUE
      AND q."availableFrom" > ${now}
      AND q."availableFrom" <= ${windowEnd}
      AND q."deadline" > q."availableFrom"
      AND n."id" IS NULL
    ORDER BY q."availableFrom" ASC, q."id" ASC
    LIMIT ${candidateLimit}
  `;
};

const resourceCandidateIds = (schoolId, cutoff, threshold, candidateLimit) =>
  prisma.$queryRaw`
    WITH completion AS (
      SELECT
        r."id" AS "resourceId",
        COUNT(DISTINCT ra."studentId") AS "audienceCount",
        COUNT(
          DISTINCT CASE
            WHEN r."type" IN ('HOMEWORK', 'REFLECTION', 'OPINION', 'OBSERVATION', 'POLL', 'SURVEY')
              THEN hs."studentId"
            ELSE ack."studentId"
          END
        ) AS "completedCount"
      FROM "resources" r
      INNER JOIN "resource_audiences" ra ON ra."resourceId" = r."id"
      INNER JOIN "student_profiles" sp ON sp."id" = ra."studentId"
      INNER JOIN "users" u ON u."id" = sp."userId"
      LEFT JOIN "resource_acknowledgements" ack
        ON ack."resourceId" = r."id" AND ack."studentId" = ra."studentId"
      LEFT JOIN "homework_submissions" hs
        ON hs."resourceId" = r."id" AND hs."studentId" = ra."studentId"
      WHERE r."schoolId" = ${schoolId}::uuid
        AND r."archived" = FALSE
        AND r."createdAt" <= ${cutoff}
        AND sp."schoolId" = r."schoolId"
        AND u."schoolId" = r."schoolId"
        AND u."kind" = 'STUDENT'
        AND u."status" = 'ACTIVE'
      GROUP BY r."id"
    )
    SELECT r."id"
    FROM "resources" r
    INNER JOIN completion c ON c."resourceId" = r."id"
    LEFT JOIN "notifications" n
      ON n."schoolId" = r."schoolId"
      AND n."sourceType" = ${RESOURCE_REMINDER_SOURCE}
      AND n."sourceId" = r."id"
    WHERE r."schoolId" = ${schoolId}::uuid
      AND r."archived" = FALSE
      AND r."createdAt" <= ${cutoff}
      AND n."id" IS NULL
      AND c."audienceCount" > 0
      AND (c."completedCount" * 100.0 / c."audienceCount") < ${threshold}
    ORDER BY r."createdAt" ASC, r."id" ASC
    LIMIT ${candidateLimit}
  `;

const safeSparkRiskWindowMinutes = async (client, schoolId) => {
  const configured = Math.trunc(
    await safeConfigNumber(client, schoolId, 'spark.streakRisk.reminderWindowMinutes'),
  );
  if (
    configured < REMINDER_AUTOMATION_CONFIG.SPARK_STREAK_RISK_MIN_WINDOW_MINUTES ||
    configured > REMINDER_AUTOMATION_CONFIG.SPARK_STREAK_RISK_MAX_WINDOW_MINUTES
  ) {
    return getConfigDefinition('spark.streakRisk.reminderWindowMinutes').defaultValue;
  }
  return configured;
};

const sparkPromptCandidateIds = (schoolId, now, windowMinutes, candidateLimit) => {
  const windowEnd = new Date(now.getTime() + windowMinutes * MINUTE_MS);
  return prisma.$queryRaw`
    SELECT prompt."id"
    FROM "spark_prompts" prompt
    LEFT JOIN "notifications" notification
      ON notification."schoolId" = prompt."schoolId"
      AND notification."sourceType" = ${SPARK_STREAK_RISK_SOURCE}
      AND notification."sourceId" = prompt."id"
    WHERE prompt."schoolId" = ${schoolId}::uuid
      AND prompt."status" NOT IN (
        'DRAFT'::"SparkPromptStatus",
        'CLOSED'::"SparkPromptStatus",
        'ARCHIVED'::"SparkPromptStatus"
      )
      AND prompt."launchAt" <= ${now}
      AND prompt."deadlineAt" > ${now}
      AND prompt."deadlineAt" <= ${windowEnd}
      AND notification."id" IS NULL
      AND EXISTS (
        SELECT 1
        FROM "student_enrollments" enrollment
        INNER JOIN "class_sections" class
          ON class."id" = enrollment."classSectionId"
          AND class."schoolId" = prompt."schoolId"
          AND class."isActive" = TRUE
        INNER JOIN "student_profiles" student ON student."id" = enrollment."studentId"
        INNER JOIN "users" account ON account."id" = student."userId"
        INNER JOIN "spark_streaks" streak ON streak."studentId" = student."id"
        WHERE enrollment."isCurrent" = TRUE
          AND student."schoolId" = prompt."schoolId"
          AND account."schoolId" = prompt."schoolId"
          AND account."kind" = 'STUDENT'::"UserKind"
          AND account."status" = 'ACTIVE'::"UserStatus"
          AND streak."currentStreak" > 0
          AND NOT EXISTS (
            SELECT 1
            FROM "spark_responses" response
            WHERE response."promptId" = prompt."id"
              AND response."studentId" = student."id"
          )
          AND (
            (
              prompt."classSectionId" IS NOT NULL
              AND enrollment."classSectionId" = prompt."classSectionId"
            )
            OR (
              prompt."classSectionId" IS NULL
              AND NOT EXISTS (
                SELECT 1
                FROM "spark_prompts" class_prompt
                WHERE class_prompt."schoolId" = prompt."schoolId"
                  AND class_prompt."classSectionId" = enrollment."classSectionId"
                  AND class_prompt."promptDate" = prompt."promptDate"
                  AND class_prompt."status" NOT IN (
                    'DRAFT'::"SparkPromptStatus",
                    'ARCHIVED'::"SparkPromptStatus"
                  )
              )
            )
          )
      )
    ORDER BY prompt."deadlineAt" ASC, prompt."id" ASC
    LIMIT ${candidateLimit}
  `;
};

const announcementAckReminderCandidates = (schoolId, now, candidateLimit) => {
  const first = ANNOUNCEMENT_ACK_REMINDER_STAGES[1];
  const second = ANNOUNCEMENT_ACK_REMINDER_STAGES[2];
  return prisma.$queryRaw`
    SELECT DISTINCT
      announcement."id",
      stage.stage_number AS "stage",
      announcement."publishedAt"
    FROM "announcements" announcement
    INNER JOIN "schools" school
      ON school."id" = announcement."schoolId"
      AND school."status" IN ('ACTIVE'::"SchoolStatus", 'TRIAL'::"SchoolStatus")
    INNER JOIN "notifications" original
      ON original."schoolId" = announcement."schoolId"
      AND original."sourceType" = ${ANNOUNCEMENT_SOURCE_TYPE}
      AND original."sourceId" = announcement."id"
    INNER JOIN "notification_recipients" delivery
      ON delivery."notificationId" = original."id"
    LEFT JOIN "student_profiles" student ON student."id" = delivery."studentId"
    LEFT JOIN "users" student_account ON student_account."id" = student."userId"
    LEFT JOIN "users" staff_account ON staff_account."id" = delivery."userId"
    CROSS JOIN (
      VALUES
        (${first.stage}, ${first.previousReminderCount}, ${first.thresholdHours}, ${first.sourceType}::text),
        (${second.stage}, ${second.previousReminderCount}, ${second.thresholdHours}, ${second.sourceType}::text)
    ) AS stage(stage_number, previous_count, threshold_hours, source_type)
    WHERE announcement."schoolId" = ${schoolId}::uuid
      AND announcement."priority" = 'URGENT'::"AnnouncementPriority"
      AND announcement."requiresAck" = TRUE
      AND announcement."publishedAt" IS NOT NULL
      AND announcement."publishedAt" + (stage.threshold_hours * INTERVAL '1 hour') <= ${now}
      AND (announcement."expiresAt" IS NULL OR announcement."expiresAt" > ${now})
      AND delivery."acknowledgedAt" IS NULL
      AND delivery."reminderCount" = stage.previous_count
      AND (
        (
          delivery."studentId" IS NOT NULL
          AND student."schoolId" = announcement."schoolId"
          AND student_account."schoolId" = announcement."schoolId"
          AND student_account."kind" = 'STUDENT'::"UserKind"
          AND student_account."status" = 'ACTIVE'::"UserStatus"
        )
        OR (
          delivery."userId" IS NOT NULL
          AND staff_account."schoolId" = announcement."schoolId"
          AND staff_account."status" = 'ACTIVE'::"UserStatus"
        )
      )
      AND NOT EXISTS (
        SELECT 1
        FROM "notifications" reminder
        WHERE reminder."schoolId" = announcement."schoolId"
          AND reminder."sourceType" = stage.source_type
          AND reminder."sourceId" = announcement."id"
      )
    ORDER BY announcement."publishedAt" ASC, announcement."id" ASC, stage.stage_number ASC
    LIMIT ${candidateLimit}
  `;
};

const emptySummary = () => ({
  schoolCount: 0,
  candidateCount: 0,
  createdCount: 0,
  replayCount: 0,
  skippedCount: 0,
  recipientCount: 0,
});

const addOutcome = (summary, result) => {
  if (result.outcome === 'CREATED') summary.createdCount += 1;
  else if (result.outcome === 'REPLAY') summary.replayCount += 1;
  else summary.skippedCount += 1;
  summary.recipientCount += result.recipientCount ?? 0;
};

export class ReminderAutomationService {
  static async sendQuizOpeningReminder({ schoolId, quizId, now = new Date() }) {
    try {
      return await prisma.$transaction(async (tx) => {
        const windowMinutes = await safeConfigNumber(
          tx,
          schoolId,
          'quiz.notifications.preOpenMinutes',
        );
        const quiz = await tx.quiz.findFirst({
          where: {
            id: quizId,
            schoolId,
            status: 'PUBLISHED',
            archivedAt: null,
            availableFrom: {
              gt: now,
              lte: new Date(now.getTime() + windowMinutes * MINUTE_MS),
            },
            deadline: { gt: now },
            classSection: { schoolId, isActive: true },
          },
          select: {
            id: true,
            title: true,
            availableFrom: true,
            classSection: {
              select: {
                id: true,
                enrollments: {
                  where: {
                    isCurrent: true,
                    student: { user: { kind: 'STUDENT', status: 'ACTIVE' } },
                  },
                  select: {
                    studentId: true,
                    student: {
                      select: {
                        schoolId: true,
                        user: { select: { schoolId: true, kind: true, status: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        });
        if (!quiz) {
          return { outcome: 'NOT_ELIGIBLE', notificationId: null, recipientCount: 0 };
        }
        const replay = await existingReminder(tx, schoolId, QUIZ_OPENING_REMINDER_SOURCE, quiz.id);
        if (replay) return replayResult(replay);
        const recipientIds = safeStudentIds(schoolId, quiz.classSection.enrollments);
        if (recipientIds.length === 0) {
          return { outcome: 'NO_RECIPIENTS', notificationId: null, recipientCount: 0 };
        }
        const notification = await tx.notification.create({
          data: {
            schoolId,
            category: 'ACADEMIC',
            title: `Quiz opening soon: ${quiz.title}`.slice(0, 180),
            body: `Your quiz “${quiz.title}” opens at ${quiz.availableFrom.toISOString()}.`,
            sourceType: QUIZ_OPENING_REMINDER_SOURCE,
            sourceId: quiz.id,
            audienceSize: recipientIds.length,
            ...buildNotificationAudience({ classSectionIds: [quiz.classSection.id] }),
          },
          select: { id: true, audienceSize: true },
        });
        await createSystemAudit(tx, {
          schoolId,
          entityType: 'Quiz',
          entityId: quiz.id,
          after: {
            reminderNotificationId: notification.id,
            recipientCount: notification.audienceSize,
            trigger: 'PRE_OPEN_WINDOW',
            windowMinutes,
          },
          source: 'scheduled-quiz-opening-reminder',
        });
        return {
          outcome: 'CREATED',
          notificationId: notification.id,
          recipientCount: notification.audienceSize,
          idempotentReplay: false,
        };
      });
    } catch (error) {
      if (error?.code !== 'P2002') throw error;
      const replay = await existingReminder(prisma, schoolId, QUIZ_OPENING_REMINDER_SOURCE, quizId);
      if (!replay) throw error;
      return replayResult(replay);
    }
  }

  static async sendQuizReminder({ schoolId, quizId, now = new Date() }) {
    try {
      return await prisma.$transaction(async (tx) => {
        const school = await tx.school.findFirst({
          where: {
            id: schoolId,
            status: { in: ACTIVE_SCHOOL_STATUSES },
            featureFlags: { some: { key: 'quiz.enabled', enabled: true } },
          },
          select: { id: true, authorUserId: true },
        });
        if (!school) {
          return { outcome: 'NOT_ELIGIBLE', notificationId: null, recipientCount: 0 };
        }
        const quiz = await tx.quiz.findFirst({
          where: {
            id: quizId,
            schoolId,
            status: 'PUBLISHED',
            archivedAt: null,
            classSection: { schoolId, isActive: true },
            deadline: {
              gt: now,
              lte: new Date(now.getTime() + REMINDER_AUTOMATION_CONFIG.QUIZ_DEADLINE_WINDOW_MS),
            },
          },
          select: {
            id: true,
            schoolId: true,
            title: true,
            deadline: true,
            classSection: {
              select: {
                enrollments: {
                  where: {
                    isCurrent: true,
                    student: { user: { kind: 'STUDENT', status: 'ACTIVE' } },
                  },
                  select: {
                    studentId: true,
                    student: {
                      select: {
                        schoolId: true,
                        user: { select: { schoolId: true, kind: true, status: true } },
                      },
                    },
                  },
                },
              },
            },
            attempts: {
              where: { status: { in: ['SUBMITTED', 'AUTO_SCORED'] } },
              select: { studentId: true },
            },
          },
        });
        if (!quiz) {
          return { outcome: 'NOT_ELIGIBLE', notificationId: null, recipientCount: 0 };
        }

        const replay = await existingReminder(tx, schoolId, QUIZ_REMINDER_SOURCE, quiz.id);
        if (replay) return replayResult(replay);

        const attemptedIds = new Set(quiz.attempts.map(({ studentId }) => studentId));
        const recipientIds = safeStudentIds(schoolId, quiz.classSection.enrollments).filter(
          (studentId) => !attemptedIds.has(studentId),
        );
        if (recipientIds.length === 0) {
          return { outcome: 'NO_RECIPIENTS', notificationId: null, recipientCount: 0 };
        }

        const notification = await tx.notification.create({
          data: {
            schoolId,
            actorUserId: announcement.authorUserId,
            requiresAcknowledgement: true,
            category: 'ACADEMIC',
            title: `Quiz reminder: ${quiz.title}`.slice(0, 180),
            body: `Your quiz “${quiz.title}” closes at ${quiz.deadline.toISOString()}. Submit before the deadline.`,
            urgent: true,
            sourceType: QUIZ_REMINDER_SOURCE,
            sourceId: quiz.id,
            recipients: { create: recipientIds.map((studentId) => ({ studentId })) },
          },
          select: { id: true, _count: { select: { recipients: true } } },
        });
        await createSystemAudit(tx, {
          schoolId,
          entityType: 'Quiz',
          entityId: quiz.id,
          after: {
            reminderNotificationId: notification.id,
            recipientCount: notification._count.recipients,
            trigger: 'TWO_HOUR_DEADLINE_WINDOW',
          },
          source: 'scheduled-quiz-reminder',
        });
        return {
          outcome: 'CREATED',
          notificationId: notification.id,
          recipientCount: notification._count.recipients,
          idempotentReplay: false,
        };
      });
    } catch (error) {
      if (error?.code !== 'P2002') throw error;
      const replay = await existingReminder(prisma, schoolId, QUIZ_REMINDER_SOURCE, quizId);
      if (!replay) throw error;
      return replayResult(replay);
    }
  }

  static async processQuizReminders({
    schoolId = null,
    now = new Date(),
    candidateLimit = REMINDER_AUTOMATION_CONFIG.DEFAULT_CANDIDATE_LIMIT,
  } = {}) {
    const schools = await eligibleSchools({ schoolId, quizFeatureRequired: true });
    const summary = { ...emptySummary(), schoolCount: schools.length };
    const limit = boundedCandidateLimit(candidateLimit);
    for (const school of schools) {
      const preOpenMinutes = await safeConfigNumber(
        prisma,
        school.id,
        'quiz.notifications.preOpenMinutes',
      );
      const openingCandidates = await quizOpeningCandidateIds(
        school.id,
        now,
        preOpenMinutes,
        limit,
      );
      summary.candidateCount += openingCandidates.length;
      for (const candidate of openingCandidates) {
        const result = await ReminderAutomationService.sendQuizOpeningReminder({
          schoolId: school.id,
          quizId: candidate.id,
          now,
        });
        addOutcome(summary, result);
      }
      const candidates = await quizCandidateIds(school.id, now, limit);
      summary.candidateCount += candidates.length;
      for (const candidate of candidates) {
        const result = await ReminderAutomationService.sendQuizReminder({
          schoolId: school.id,
          quizId: candidate.id,
          now,
        });
        addOutcome(summary, result);
      }
    }
    return summary;
  }

  static async sendResourceReminder({ schoolId, resourceId, now = new Date() }) {
    try {
      return await prisma.$transaction(async (tx) => {
        const school = await tx.school.findFirst({
          where: { id: schoolId, status: { in: ACTIVE_SCHOOL_STATUSES } },
          select: { id: true },
        });
        if (!school) {
          return { outcome: 'NOT_ELIGIBLE', notificationId: null, recipientCount: 0 };
        }
        const resource = await tx.resource.findFirst({
          where: {
            id: resourceId,
            schoolId,
            archived: false,
          },
          select: {
            id: true,
            schoolId: true,
            type: true,
            title: true,
            createdAt: true,
            audiences: {
              where: {
                studentId: { not: null },
                student: { user: { kind: 'STUDENT', status: 'ACTIVE' } },
              },
              select: {
                studentId: true,
                student: {
                  select: {
                    schoolId: true,
                    user: { select: { schoolId: true, kind: true, status: true } },
                  },
                },
              },
            },
            acknowledgements: { select: { studentId: true } },
            submissions: { select: { studentId: true } },
          },
        });
        if (!resource) {
          return { outcome: 'NOT_ELIGIBLE', notificationId: null, recipientCount: 0 };
        }

        const replay = await existingReminder(tx, schoolId, RESOURCE_REMINDER_SOURCE, resource.id);
        if (replay) return replayResult(replay);

        const [windowHours, threshold] = await Promise.all([
          safeConfigNumber(tx, schoolId, 'resources.acknowledgement.reminderWindowHours'),
          safeConfigNumber(tx, schoolId, 'resources.acknowledgement.reminderThresholdPercent'),
        ]);
        if (now.getTime() - resource.createdAt.getTime() < windowHours * 60 * 60 * 1000) {
          return { outcome: 'NOT_DUE', notificationId: null, recipientCount: 0 };
        }

        const audienceIds = safeStudentIds(schoolId, resource.audiences);
        const completedIds = new Set(
          (RESPONSE_ACTIVITY_TYPES.includes(resource.type)
            ? resource.submissions
            : resource.acknowledgements
          ).map(({ studentId }) => studentId),
        );
        const completedAudienceCount = audienceIds.filter((studentId) =>
          completedIds.has(studentId),
        ).length;
        const completionPercent =
          audienceIds.length === 0 ? 100 : (completedAudienceCount / audienceIds.length) * 100;
        if (completionPercent >= threshold) {
          return { outcome: 'AT_THRESHOLD', notificationId: null, recipientCount: 0 };
        }

        const recipientIds = audienceIds.filter((studentId) => !completedIds.has(studentId));
        if (recipientIds.length === 0) {
          return { outcome: 'NO_RECIPIENTS', notificationId: null, recipientCount: 0 };
        }

        const notification = await tx.notification.create({
          data: {
            schoolId,
            category: 'ACADEMIC',
            title: `Reminder: ${resource.title}`.slice(0, 180),
            body: RESPONSE_ACTIVITY_TYPES.includes(resource.type)
              ? 'A learning activity response is still pending.'
              : 'A learning activity acknowledgement is still pending.',
            sourceType: RESOURCE_REMINDER_SOURCE,
            sourceId: resource.id,
            recipients: { create: recipientIds.map((studentId) => ({ studentId })) },
          },
          select: { id: true, _count: { select: { recipients: true } } },
        });
        await createSystemAudit(tx, {
          schoolId,
          entityType: 'ResourceReminder',
          entityId: notification.id,
          after: {
            resourceId: resource.id,
            recipientCount: notification._count.recipients,
            completionPercent: Math.round(completionPercent * 100) / 100,
          },
          source: 'scheduled-resource-reminder',
        });
        return {
          outcome: 'CREATED',
          notificationId: notification.id,
          recipientCount: notification._count.recipients,
          idempotentReplay: false,
        };
      });
    } catch (error) {
      if (error?.code !== 'P2002') throw error;
      const replay = await existingReminder(prisma, schoolId, RESOURCE_REMINDER_SOURCE, resourceId);
      if (!replay) throw error;
      return replayResult(replay);
    }
  }

  static async processResourceReminders({
    schoolId = null,
    now = new Date(),
    candidateLimit = REMINDER_AUTOMATION_CONFIG.DEFAULT_CANDIDATE_LIMIT,
  } = {}) {
    const schools = await eligibleSchools({ schoolId });
    const summary = { ...emptySummary(), schoolCount: schools.length };
    const limit = boundedCandidateLimit(candidateLimit);
    for (const school of schools) {
      const [windowHours, threshold] = await Promise.all([
        safeConfigNumber(prisma, school.id, 'resources.acknowledgement.reminderWindowHours'),
        safeConfigNumber(prisma, school.id, 'resources.acknowledgement.reminderThresholdPercent'),
      ]);
      const cutoff = new Date(now.getTime() - windowHours * 60 * 60 * 1000);
      const candidates = await resourceCandidateIds(school.id, cutoff, threshold, limit);
      summary.candidateCount += candidates.length;
      for (const candidate of candidates) {
        const result = await ReminderAutomationService.sendResourceReminder({
          schoolId: school.id,
          resourceId: candidate.id,
          now,
        });
        addOutcome(summary, result);
      }
    }
    return summary;
  }

  static async sendSparkStreakRiskReminder({ schoolId, promptId, now = new Date() }) {
    try {
      return await prisma.$transaction(async (tx) => {
        const school = await tx.school.findFirst({
          where: {
            id: schoolId,
            status: { in: ACTIVE_SCHOOL_STATUSES },
            featureFlags: { some: { key: 'spark.enabled', enabled: true } },
          },
          select: { id: true, timezone: true },
        });
        if (!school || !isSparkStreakRiskEvening(now, school.timezone)) {
          return { outcome: 'NOT_ELIGIBLE', notificationId: null, recipientCount: 0 };
        }
        const windowMinutes = await safeSparkRiskWindowMinutes(tx, schoolId);
        const prompt = await tx.sparkPrompt.findFirst({
          where: {
            id: promptId,
            schoolId,
            status: { notIn: ['DRAFT', 'CLOSED', 'ARCHIVED'] },
            launchAt: { lte: now },
            deadlineAt: {
              gt: now,
              lte: new Date(now.getTime() + windowMinutes * MINUTE_MS),
            },
            OR: [{ classSectionId: null }, { classSection: { schoolId, isActive: true } }],
          },
          select: {
            id: true,
            promptDate: true,
            classSectionId: true,
          },
        });
        if (!prompt) {
          return { outcome: 'NOT_ELIGIBLE', notificationId: null, recipientCount: 0 };
        }

        const replay = await existingReminder(tx, schoolId, SPARK_STREAK_RISK_SOURCE, prompt.id);
        if (replay) return replayResult(replay);

        const enrollments = await tx.studentEnrollment.findMany({
          where: {
            isCurrent: true,
            classSection: prompt.classSectionId
              ? { id: prompt.classSectionId, schoolId, isActive: true }
              : {
                  schoolId,
                  isActive: true,
                  sparkPrompts: {
                    none: {
                      schoolId,
                      promptDate: prompt.promptDate,
                      status: { notIn: ['DRAFT', 'ARCHIVED'] },
                    },
                  },
                },
            student: {
              schoolId,
              user: { schoolId, kind: 'STUDENT', status: 'ACTIVE' },
              sparkStreaks: {
                some: {
                  currentStreak: { gt: 0 },
                },
              },
              sparkResponses: { none: { promptId: prompt.id } },
            },
          },
          orderBy: { studentId: 'asc' },
          select: {
            studentId: true,
            student: {
              select: {
                schoolId: true,
                user: { select: { schoolId: true, kind: true, status: true } },
              },
            },
          },
        });
        const recipientIds = safeStudentIds(schoolId, enrollments);
        if (!recipientIds.length) {
          return { outcome: 'NO_RECIPIENTS', notificationId: null, recipientCount: 0 };
        }

        const notification = await tx.notification.create({
          data: {
            schoolId,
            ...SPARK_STREAK_RISK_NOTIFICATION,
            sourceType: SPARK_STREAK_RISK_SOURCE,
            sourceId: prompt.id,
            recipients: { create: recipientIds.map((studentId) => ({ studentId })) },
          },
          select: { id: true, _count: { select: { recipients: true } } },
        });
        await createSystemAudit(tx, {
          schoolId,
          entityType: 'SparkPrompt',
          entityId: prompt.id,
          after: {
            reminderNotificationId: notification.id,
            recipientCount: notification._count.recipients,
            trigger: 'EVENING_DEADLINE_RISK',
            windowMinutes,
          },
          source: 'scheduled-spark-streak-risk',
        });
        return {
          outcome: 'CREATED',
          notificationId: notification.id,
          recipientCount: notification._count.recipients,
          idempotentReplay: false,
        };
      });
    } catch (error) {
      if (error?.code !== 'P2002') throw error;
      const replay = await existingReminder(prisma, schoolId, SPARK_STREAK_RISK_SOURCE, promptId);
      if (!replay) throw error;
      return replayResult(replay);
    }
  }

  static async processSparkStreakRiskReminders({
    schoolId = null,
    now = new Date(),
    candidateLimit = REMINDER_AUTOMATION_CONFIG.DEFAULT_CANDIDATE_LIMIT,
  } = {}) {
    const schools = await eligibleSparkSchools(schoolId);
    const summary = { ...emptySummary(), schoolCount: schools.length };
    const limit = boundedCandidateLimit(candidateLimit);
    for (const school of schools) {
      if (!isSparkStreakRiskEvening(now, school.timezone)) continue;
      const windowMinutes = await safeSparkRiskWindowMinutes(prisma, school.id);
      const candidates = await sparkPromptCandidateIds(school.id, now, windowMinutes, limit);
      summary.candidateCount += candidates.length;
      for (const candidate of candidates) {
        const result = await ReminderAutomationService.sendSparkStreakRiskReminder({
          schoolId: school.id,
          promptId: candidate.id,
          now,
        });
        addOutcome(summary, result);
      }
    }
    return summary;
  }

  static async sendAnnouncementAcknowledgementReminder({
    schoolId,
    announcementId,
    stage,
    now = new Date(),
  }) {
    const stageDefinition = announcementAckReminderStage(stage);
    if (!stageDefinition) {
      return { outcome: 'NOT_ELIGIBLE', notificationId: null, recipientCount: 0 };
    }
    try {
      return await prisma.$transaction(async (tx) => {
        const lockKey = announcementAckReminderLockKey(announcementId, stageDefinition.stage);
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
        const school = await tx.school.findFirst({
          where: { id: schoolId, status: { in: ACTIVE_SCHOOL_STATUSES } },
          select: { id: true },
        });
        if (!school) {
          return { outcome: 'NOT_ELIGIBLE', notificationId: null, recipientCount: 0 };
        }

        const replay = await existingReminder(
          tx,
          schoolId,
          stageDefinition.sourceType,
          announcementId,
        );
        if (replay) return replayResult(replay);

        const dueAt = new Date(now.getTime() - stageDefinition.thresholdHours * 60 * 60 * 1000);
        const announcement = await tx.announcement.findFirst({
          where: {
            id: announcementId,
            schoolId,
            priority: 'URGENT',
            requiresAck: true,
            publishedAt: { not: null, lte: dueAt },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          select: { id: true },
        });
        if (!announcement) {
          return { outcome: 'NOT_ELIGIBLE', notificationId: null, recipientCount: 0 };
        }

        const original = await tx.notification.findFirst({
          where: {
            schoolId,
            sourceType: ANNOUNCEMENT_SOURCE_TYPE,
            sourceId: announcement.id,
          },
          select: { id: true },
        });
        if (!original) {
          return { outcome: 'NO_RECIPIENTS', notificationId: null, recipientCount: 0 };
        }

        const recipients = await tx.$queryRaw`
          SELECT delivery."id", delivery."studentId", delivery."userId"
          FROM "notification_recipients" delivery
          LEFT JOIN "student_profiles" student ON student."id" = delivery."studentId"
          LEFT JOIN "users" student_account ON student_account."id" = student."userId"
          LEFT JOIN "users" staff_account ON staff_account."id" = delivery."userId"
          WHERE delivery."notificationId" = ${original.id}::uuid
            AND delivery."acknowledgedAt" IS NULL
            AND delivery."reminderCount" = ${stageDefinition.previousReminderCount}
            AND (
              (
                delivery."studentId" IS NOT NULL
                AND student."schoolId" = ${schoolId}::uuid
                AND student_account."schoolId" = ${schoolId}::uuid
                AND student_account."kind" = 'STUDENT'::"UserKind"
                AND student_account."status" = 'ACTIVE'::"UserStatus"
              )
              OR (
                delivery."userId" IS NOT NULL
                AND staff_account."schoolId" = ${schoolId}::uuid
                AND staff_account."status" = 'ACTIVE'::"UserStatus"
              )
            )
          ORDER BY delivery."id" ASC
          FOR UPDATE OF delivery
        `;
        if (!recipients.length) {
          return { outcome: 'NO_RECIPIENTS', notificationId: null, recipientCount: 0 };
        }

        const notification = await tx.notification.create({
          data: {
            schoolId,
            ...ANNOUNCEMENT_ACK_REMINDER_NOTIFICATION,
            sourceType: stageDefinition.sourceType,
            sourceId: announcement.id,
            recipients: {
              create: recipients.map((recipient) =>
                recipient.studentId
                  ? { studentId: recipient.studentId }
                  : { userId: recipient.userId },
              ),
            },
          },
          select: { id: true, _count: { select: { recipients: true } } },
        });
        const updated = await tx.notificationRecipient.updateMany({
          where: {
            id: { in: recipients.map(({ id }) => id) },
            acknowledgedAt: null,
            reminderCount: stageDefinition.previousReminderCount,
          },
          data: { reminderCount: stageDefinition.stage },
        });
        if (updated.count !== recipients.length) {
          throw new Error('Announcement acknowledgement delivery changed during reminder creation');
        }
        await createSystemAudit(tx, {
          schoolId,
          entityType: 'Announcement',
          entityId: announcement.id,
          after: {
            reminderNotificationId: notification.id,
            reminderStage: stageDefinition.stage,
            thresholdHours: stageDefinition.thresholdHours,
            recipientCount: notification._count.recipients,
          },
          source: 'scheduled-announcement-ack-reminder',
        });
        return {
          outcome: 'CREATED',
          notificationId: notification.id,
          recipientCount: notification._count.recipients,
          idempotentReplay: false,
        };
      });
    } catch (error) {
      if (error?.code !== 'P2002') throw error;
      const replay = await existingReminder(
        prisma,
        schoolId,
        stageDefinition.sourceType,
        announcementId,
      );
      if (!replay) throw error;
      return replayResult(replay);
    }
  }

  static async processAnnouncementAcknowledgementReminders({
    schoolId = null,
    now = new Date(),
    candidateLimit = REMINDER_AUTOMATION_CONFIG.DEFAULT_CANDIDATE_LIMIT,
  } = {}) {
    const schools = await eligibleSchools({ schoolId });
    const summary = { ...emptySummary(), schoolCount: schools.length };
    const limit = boundedCandidateLimit(candidateLimit);
    for (const school of schools) {
      const candidates = await announcementAckReminderCandidates(school.id, now, limit);
      summary.candidateCount += candidates.length;
      for (const candidate of candidates) {
        const result = await ReminderAutomationService.sendAnnouncementAcknowledgementReminder({
          schoolId: school.id,
          announcementId: candidate.id,
          stage: Number(candidate.stage),
          now,
        });
        addOutcome(summary, result);
      }
    }
    return summary;
  }
}
