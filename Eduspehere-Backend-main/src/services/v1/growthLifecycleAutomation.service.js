import { Prisma } from '@prisma/client';
import { prisma } from '@/config/app.config.js';
import { GrowthService } from '@/services/v1/growth.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const TIER_TWO_OVERDUE_MS = 48 * 60 * 60 * 1000;
const ACTIVE_SCHOOL_STATUSES = ['ACTIVE', 'TRIAL'];
const DEFAULT_CANDIDATE_LIMIT = 500;
const MAX_CANDIDATE_LIMIT = 1000;
const TIER_TWO_OVERDUE_SOURCE = 'GROWTH_TIER2_OVERDUE';

export const TIER_TWO_OVERDUE_NOTIFICATION = Object.freeze({
  category: 'SYSTEM',
  title: 'Tier 2 concern requires Principal review',
  body: 'A Tier 2 concern has remained unacknowledged for 48 hours and requires Principal review.',
  urgent: true,
});

const utcDay = (value = new Date()) =>
  new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));

export const scheduledCycleTransition = (cycle, now = new Date()) => {
  const day = utcDay(now);
  if (cycle.status !== 'PLANNED' || cycle.startsOn > day) return null;
  return cycle.endsOn < day ? 'FROZEN' : 'OPEN';
};

export const isTierTwoConcernOverdue = (concern, now = new Date()) =>
  concern.tier === 'TIER_2' &&
  !concern.acknowledgedByUserId &&
  !concern.resolvedAt &&
  !['APPROVED', 'RESOLVED', 'ARCHIVED', 'CANCELLED'].includes(concern.status) &&
  concern.openedAt <= new Date(now.getTime() - TIER_TWO_OVERDUE_MS);

const candidateLimitFor = (value) => {
  const number = Number(value ?? DEFAULT_CANDIDATE_LIMIT);
  if (!Number.isInteger(number) || number < 1) return DEFAULT_CANDIDATE_LIMIT;
  return Math.min(number, MAX_CANDIDATE_LIMIT);
};

const systemAudit = (tx, { schoolId, action, entityType, entityId, after, source }) =>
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

const eligibleSchools = (schoolId = null) =>
  prisma.school.findMany({
    where: {
      ...(schoolId ? { id: schoolId } : {}),
      status: { in: ACTIVE_SCHOOL_STATUSES },
      featureFlags: { some: { key: 'growth.enabled', enabled: true } },
    },
    orderBy: { id: 'asc' },
    select: { id: true },
  });

const duePlannedCycles = (schoolIds, day, limit) =>
  prisma.growthCycle.findMany({
    where: {
      schoolId: { in: schoolIds },
      status: 'PLANNED',
      startsOn: { lte: day },
    },
    orderBy: [{ startsOn: 'asc' }, { id: 'asc' }],
    take: limit,
    select: { id: true, schoolId: true },
  });

const overdueCycles = (schoolIds, day, limit) =>
  prisma.growthCycle.findMany({
    where: {
      schoolId: { in: schoolIds },
      status: { in: ['OPEN', 'FROZEN'] },
      endsOn: { lt: day },
    },
    orderBy: [{ endsOn: 'asc' }, { id: 'asc' }],
    take: limit,
    select: { id: true, schoolId: true },
  });

const advanceDueCycle = (cycleId, schoolId, now) =>
  prisma.$transaction(async (tx) => {
    const day = utcDay(now);
    const locked = await tx.$queryRaw`
      SELECT cycle."id"
      FROM "growth_cycles" cycle
      INNER JOIN "schools" school ON school."id" = cycle."schoolId"
      INNER JOIN "feature_flags" feature
        ON feature."schoolId" = cycle."schoolId"
        AND feature."key" = 'growth.enabled'
        AND feature."enabled" = TRUE
      WHERE cycle."id" = ${cycleId}::uuid
        AND cycle."schoolId" = ${schoolId}::uuid
        AND cycle."status" = 'PLANNED'::"GrowthCycleStatus"
        AND cycle."startsOn" <= ${day}
        AND school."status" IN ('ACTIVE'::"SchoolStatus", 'TRIAL'::"SchoolStatus")
      FOR UPDATE OF cycle
    `;
    if (!locked.length) return { outcome: 'REPLAY' };
    const cycle = await tx.growthCycle.findFirst({
      where: { id: cycleId, schoolId, status: 'PLANNED', startsOn: { lte: day } },
      select: { id: true, startsOn: true, endsOn: true, status: true },
    });
    if (!cycle) return { outcome: 'REPLAY' };
    const status = scheduledCycleTransition(cycle, now);
    if (!status) return { outcome: 'NOT_DUE' };
    await tx.growthCycle.update({ where: { id: cycle.id }, data: { status } });
    await systemAudit(tx, {
      schoolId,
      action: 'UPDATE',
      entityType: 'GrowthCycle',
      entityId: cycle.id,
      after: {
        previousStatus: cycle.status,
        status,
        transitionReason: status === 'OPEN' ? 'SCHEDULED_START' : 'MISSED_SCHEDULED_WINDOW',
        processedAt: now,
      },
      source: 'scheduled-growth-lifecycle',
    });
    return { outcome: status === 'OPEN' ? 'OPENED' : 'FROZEN' };
  });

const retryTransientTransaction = async (operation) => {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      const retryable =
        error?.code === 'P2034' ||
        ['40001', '40P01'].includes(error?.meta?.code) ||
        /could not serialize access|deadlock detected/i.test(String(error?.message));
      if (!retryable || attempt === 3) throw error;
    }
  }
  return operation();
};

const overdueConcernCandidates = async (schoolIds, cutoff, limit) => {
  if (!schoolIds.length) return [];
  const tenantIds = Prisma.join(schoolIds.map((schoolId) => Prisma.sql`${schoolId}::uuid`));
  return prisma.$queryRaw`
    SELECT concern."id", cycle."schoolId"
    FROM "concern_escalations" concern
    INNER JOIN "growth_cycles" cycle ON cycle."id" = concern."cycleId"
    LEFT JOIN "notifications" notification
      ON notification."schoolId" = cycle."schoolId"
      AND notification."sourceType" = ${TIER_TWO_OVERDUE_SOURCE}
      AND notification."sourceId" = concern."id"
    WHERE cycle."schoolId" IN (${tenantIds})
      AND concern."tier" = 'TIER_2'::"ConcernTier"
      AND concern."openedAt" <= ${cutoff}
      AND concern."acknowledgedByUserId" IS NULL
      AND concern."resolvedAt" IS NULL
      AND concern."status" NOT IN (
        'APPROVED'::"WorkflowStatus",
        'RESOLVED'::"WorkflowStatus",
        'ARCHIVED'::"WorkflowStatus",
        'CANCELLED'::"WorkflowStatus"
      )
      AND notification."id" IS NULL
    ORDER BY concern."openedAt" ASC, concern."id" ASC
    LIMIT ${limit}
  `;
};

const existingOverdueNotification = (client, schoolId, escalationId) =>
  client.notification.findFirst({
    where: {
      schoolId,
      sourceType: TIER_TWO_OVERDUE_SOURCE,
      sourceId: escalationId,
    },
    select: { id: true, _count: { select: { recipients: true } } },
  });

const replayNotification = (notification) => ({
  outcome: 'REPLAY',
  notificationId: notification.id,
  recipientCount: notification._count.recipients,
});

const escalateOverdueConcern = async (escalationId, schoolId, now) => {
  try {
    return await prisma.$transaction(async (tx) => {
      const cutoff = new Date(now.getTime() - TIER_TWO_OVERDUE_MS);
      const locked = await tx.$queryRaw`
        SELECT concern."id"
        FROM "concern_escalations" concern
        INNER JOIN "growth_cycles" cycle ON cycle."id" = concern."cycleId"
        INNER JOIN "schools" school ON school."id" = cycle."schoolId"
        INNER JOIN "feature_flags" feature
          ON feature."schoolId" = cycle."schoolId"
          AND feature."key" = 'growth.enabled'
          AND feature."enabled" = TRUE
        WHERE concern."id" = ${escalationId}::uuid
          AND cycle."schoolId" = ${schoolId}::uuid
          AND concern."tier" = 'TIER_2'::"ConcernTier"
          AND concern."openedAt" <= ${cutoff}
          AND concern."acknowledgedByUserId" IS NULL
          AND concern."resolvedAt" IS NULL
          AND concern."status" NOT IN (
            'APPROVED'::"WorkflowStatus",
            'RESOLVED'::"WorkflowStatus",
            'ARCHIVED'::"WorkflowStatus",
            'CANCELLED'::"WorkflowStatus"
          )
          AND school."status" IN ('ACTIVE'::"SchoolStatus", 'TRIAL'::"SchoolStatus")
        FOR UPDATE OF concern
      `;
      if (!locked.length) {
        const replay = await existingOverdueNotification(tx, schoolId, escalationId);
        return replay ? replayNotification(replay) : { outcome: 'NOT_ELIGIBLE' };
      }
      const replay = await existingOverdueNotification(tx, schoolId, escalationId);
      if (replay) return replayNotification(replay);
      const principals = await tx.user.findMany({
        where: { schoolId, kind: 'PRINCIPAL', status: 'ACTIVE' },
        orderBy: { id: 'asc' },
        select: { id: true },
      });
      if (!principals.length) return { outcome: 'NO_RECIPIENTS', recipientCount: 0 };
      const notification = await tx.notification.create({
        data: {
          schoolId,
          ...TIER_TWO_OVERDUE_NOTIFICATION,
          sourceType: TIER_TWO_OVERDUE_SOURCE,
          sourceId: escalationId,
          recipients: { create: principals.map(({ id: userId }) => ({ userId })) },
        },
        select: { id: true, _count: { select: { recipients: true } } },
      });
      await systemAudit(tx, {
        schoolId,
        action: 'ESCALATE',
        entityType: 'ConcernEscalation',
        entityId: escalationId,
        after: {
          notificationId: notification.id,
          recipientCount: notification._count.recipients,
          thresholdHours: 48,
          processedAt: now,
        },
        source: 'scheduled-growth-tier2-overdue',
      });
      return {
        outcome: 'CREATED',
        notificationId: notification.id,
        recipientCount: notification._count.recipients,
      };
    });
  } catch (error) {
    if (error?.code !== 'P2002') throw error;
    const replay = await existingOverdueNotification(prisma, schoolId, escalationId);
    if (!replay) throw error;
    return replayNotification(replay);
  }
};

const emptySummary = (now) => ({
  processedAt: now,
  schoolCount: 0,
  cycles: {
    plannedCandidateCount: 0,
    openedCount: 0,
    frozenCount: 0,
    overdueCandidateCount: 0,
    computedCount: 0,
    replayCount: 0,
    skippedCount: 0,
    studentsCalculated: 0,
    anomaliesFlagged: 0,
  },
  concerns: {
    candidateCount: 0,
    notificationCount: 0,
    replayCount: 0,
    skippedCount: 0,
    recipientCount: 0,
  },
});

export class GrowthLifecycleAutomationService {
  static async processScheduledLifecycle({
    schoolId = null,
    now = new Date(),
    candidateLimit = DEFAULT_CANDIDATE_LIMIT,
  } = {}) {
    const limit = candidateLimitFor(candidateLimit);
    const day = utcDay(now);
    const schools = await eligibleSchools(schoolId);
    const schoolIds = schools.map(({ id }) => id);
    const summary = { ...emptySummary(now), schoolCount: schools.length };
    if (!schoolIds.length) return summary;

    const planned = await duePlannedCycles(schoolIds, day, limit);
    summary.cycles.plannedCandidateCount = planned.length;
    for (const cycle of planned) {
      const result = await advanceDueCycle(cycle.id, cycle.schoolId, now);
      if (result.outcome === 'OPENED') summary.cycles.openedCount += 1;
      else if (result.outcome === 'FROZEN') summary.cycles.frozenCount += 1;
      else if (result.outcome === 'REPLAY') summary.cycles.replayCount += 1;
      else summary.cycles.skippedCount += 1;
    }

    const overdue = await overdueCycles(schoolIds, day, limit);
    summary.cycles.overdueCandidateCount = overdue.length;
    for (const cycle of overdue) {
      const result = await retryTransientTransaction(() =>
        GrowthService.recalculateForSystem(cycle.id, {
          schoolId: cycle.schoolId,
          now,
        }),
      );
      if (result.outcome === 'COMPUTED') {
        summary.cycles.computedCount += 1;
        summary.cycles.studentsCalculated += result.studentsCalculated;
        summary.cycles.anomaliesFlagged += result.anomaliesFlagged;
      } else if (result.outcome === 'ALREADY_COMPUTED') {
        summary.cycles.replayCount += 1;
      } else {
        summary.cycles.skippedCount += 1;
      }
    }

    const cutoff = new Date(now.getTime() - TIER_TWO_OVERDUE_MS);
    const concerns = await overdueConcernCandidates(schoolIds, cutoff, limit);
    summary.concerns.candidateCount = concerns.length;
    for (const concern of concerns) {
      const result = await escalateOverdueConcern(concern.id, concern.schoolId, now);
      if (result.outcome === 'CREATED') summary.concerns.notificationCount += 1;
      else if (result.outcome === 'REPLAY') summary.concerns.replayCount += 1;
      else summary.concerns.skippedCount += 1;
      summary.concerns.recipientCount += result.recipientCount ?? 0;
    }
    return summary;
  }
}
