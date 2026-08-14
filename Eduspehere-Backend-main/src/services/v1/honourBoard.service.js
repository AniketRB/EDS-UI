import crypto from 'node:crypto';
import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { WallService } from '@/services/v1/wall.service.js';

const TOP_GROWTH_LEADER = 'TOP_GROWTH_LEADER';
const LEADER_LIMIT = 10;
const MAX_HOUSE_POINTS = 2_147_483_647;

const identityFor = (actor, permission) => {
  const identity = {
    userId: actor?.id ?? actor?.userId,
    schoolId: actor?.schoolId,
    kind: actor?.kind ?? actor?.userType,
    permissions: actor?.permissions ?? [],
  };
  const required = Array.isArray(permission) ? permission : [permission];
  if (
    !identity.userId ||
    !identity.schoolId ||
    !['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind) ||
    !required.some((slug) => identity.permissions.includes(slug))
  ) {
    throw new CustomError('Honour Board administrator access is required', 403);
  }
  return identity;
};

const assertEnabled = async (client, schoolId) => {
  const feature = await client.featureFlag.findUnique({
    where: { schoolId_key: { schoolId, key: 'houseCup.enabled' } },
    select: { enabled: true },
  });
  if (!feature?.enabled) throw new CustomError('Honour Board is not enabled for this school', 404);
};

const idempotencyKeyFor = (rawKey) => {
  const key = String(rawKey ?? '').trim();
  if (!key || key.length > 160) {
    throw new CustomError('A valid Idempotency-Key header is required', 400);
  }
  return key;
};

const requestHash = (value) =>
  crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');

const audit = (tx, { schoolId, actorUserId, action, entityType, entityId, after, source }) =>
  tx.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action,
      entityType,
      entityId,
      after,
      metadata: { source },
    },
  });

const publicHouse = (house, rank = null) => ({
  id: house.id,
  name: house.name,
  color: house.color,
  points: house.points,
  rank,
  growthImpact: 'NONE',
});

export const rankGrowthLeaders = (rows) => {
  let previousScore = null;
  let previousRank = 0;
  return rows.map((row, index) => {
    const score = Number(row.overallScore);
    const rank = previousScore === score ? previousRank : index + 1;
    previousScore = score;
    previousRank = rank;
    return { ...row, rank };
  });
};

export const growthLeaderRecognitionCopy = ({ fullName, cycleNumber }) => ({
  title: `Top Growth Leader: ${fullName}`,
  body: `Recognized for positive growth during Cycle ${cycleNumber}.`,
});

const featureState = (entry) => {
  const post = entry?.wallPost;
  if (!post) return { state: 'AVAILABLE', featured: false, wallPost: null };
  return {
    state: post.status,
    featured: post.status === 'PUBLISHED' && post.public,
    wallPost: {
      id: post.id,
      status: post.status,
      public: post.public,
      publishedAt: post.publishedAt,
      reviewDeadlineAt: post.reviewDeadlineAt,
    },
  };
};

const currentLeaderboard = async (schoolId) => {
  const cycle = await prisma.growthCycle.findFirst({
    where: {
      schoolId,
      snapshots: { some: { isCurrent: true } },
    },
    orderBy: [{ startsOn: 'desc' }, { cycleNumber: 'desc' }],
    select: {
      id: true,
      academicYearId: true,
      cycleNumber: true,
      startsOn: true,
      endsOn: true,
      status: true,
      lastRecalculatedAt: true,
    },
  });
  if (!cycle) return { cycle: null, leaders: [] };

  const snapshots = await prisma.growthScoreSnapshot.findMany({
    where: {
      cycleId: cycle.id,
      isCurrent: true,
      student: {
        schoolId,
        user: { schoolId, kind: 'STUDENT', status: 'ACTIVE' },
      },
    },
    orderBy: [{ overallScore: 'desc' }, { id: 'asc' }],
    take: LEADER_LIMIT,
    select: {
      studentId: true,
      overallScore: true,
      direction: true,
      growthState: { select: { label: true, color: true } },
      student: {
        select: {
          userId: true,
          rollNo: true,
          admissionNo: true,
          user: { select: { fullName: true, avatarUrl: true } },
          enrollments: {
            where: { academicYearId: cycle.academicYearId },
            take: 1,
            select: {
              rollNo: true,
              classSection: { select: { id: true, displayName: true } },
            },
          },
        },
      },
    },
  });
  const entries = snapshots.length
    ? await prisma.honourBoardEntry.findMany({
        where: {
          cycleId: cycle.id,
          type: TOP_GROWTH_LEADER,
          studentId: { in: snapshots.map(({ studentId }) => studentId) },
        },
        select: {
          id: true,
          studentId: true,
          wallPost: {
            select: {
              id: true,
              status: true,
              public: true,
              publishedAt: true,
              reviewDeadlineAt: true,
            },
          },
        },
      })
    : [];
  const entryByStudent = new Map(entries.map((entry) => [entry.studentId, entry]));
  const ranked = rankGrowthLeaders(snapshots);
  return {
    cycle: {
      id: cycle.id,
      cycleNumber: cycle.cycleNumber,
      startsOn: cycle.startsOn,
      endsOn: cycle.endsOn,
      status: cycle.status,
      lastRecalculatedAt: cycle.lastRecalculatedAt,
    },
    leaders: ranked.map((snapshot) => {
      const enrollment = snapshot.student.enrollments[0];
      return {
        studentId: snapshot.studentId,
        userId: snapshot.student.userId,
        fullName: snapshot.student.user.fullName,
        avatarUrl: snapshot.student.user.avatarUrl,
        rollNo: enrollment?.rollNo ?? snapshot.student.rollNo,
        admissionNo: snapshot.student.admissionNo,
        class: enrollment?.classSection ?? null,
        score: Number(snapshot.overallScore),
        direction: snapshot.direction,
        state: snapshot.growthState,
        rank: snapshot.rank,
        recognition: featureState(entryByStudent.get(snapshot.studentId)),
      };
    }),
  };
};

const toPublicLeaderboard = ({ cycle, leaders }) => ({
  cycle,
  leaders: leaders.map(({ userId: _userId, ...leader }) => leader),
});

const pointEntrySelect = {
  id: true,
  points: true,
  reason: true,
  createdAt: true,
  house: { select: { id: true, name: true, color: true } },
  actor: { select: { id: true, fullName: true, kind: true } },
};

const featureEntrySelect = {
  id: true,
  cycleId: true,
  studentId: true,
  score: true,
  featureIdempotencyKey: true,
  featureRequestHash: true,
  featuredByUserId: true,
  wallPost: {
    select: {
      id: true,
      status: true,
      public: true,
      publishedAt: true,
      reviewDeadlineAt: true,
    },
  },
};

export class HonourBoardService {
  static async get(actor) {
    const identity = identityFor(actor, ['honour-board:read', 'honour-board:manage']);
    await assertEnabled(prisma, identity.schoolId);
    const [houses, recentPointEntries, leaderboard] = await Promise.all([
      prisma.house.findMany({
        where: { schoolId: identity.schoolId, isActive: true },
        orderBy: [{ points: 'desc' }, { name: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, color: true, points: true },
      }),
      prisma.housePointEntry.findMany({
        where: { schoolId: identity.schoolId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 20,
        select: pointEntrySelect,
      }),
      currentLeaderboard(identity.schoolId),
    ]);
    return {
      cultureOnly: true,
      growthImpact: 'NONE',
      houses: houses.map((house, index) => publicHouse(house, index + 1)),
      recentPointEntries,
      topGrowthLeaders: toPublicLeaderboard(leaderboard),
    };
  }

  static async addHousePoints(houseId, input, actor, rawIdempotencyKey) {
    const identity = identityFor(actor, 'honour-board:manage');
    await assertEnabled(prisma, identity.schoolId);
    const idempotencyKey = idempotencyKeyFor(rawIdempotencyKey);
    const hash = requestHash({ houseId, points: input.points, reason: input.reason });
    const execute = () =>
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`house-points:${identity.userId}:${idempotencyKey}`}, 0))`;
        const existing = await tx.housePointEntry.findUnique({
          where: {
            actorUserId_idempotencyKey: { actorUserId: identity.userId, idempotencyKey },
          },
          select: { ...pointEntrySelect, requestHash: true, houseId: true },
        });
        if (existing) {
          if (existing.requestHash !== hash || existing.houseId !== houseId) {
            throw new CustomError('Idempotency-Key was already used for another House action', 409);
          }
          const house = await tx.house.findFirst({
            where: { id: existing.houseId, schoolId: identity.schoolId },
            select: { id: true, name: true, color: true, points: true },
          });
          const { requestHash: _hash, houseId: _houseId, ...entry } = existing;
          return {
            house: publicHouse(house),
            entry,
            growthImpact: 'NONE',
            idempotentReplay: true,
          };
        }
        const locked = await tx.$queryRaw`
          SELECT "id"
          FROM "houses"
          WHERE "id" = ${houseId}::uuid
            AND "schoolId" = ${identity.schoolId}::uuid
            AND "isActive" = TRUE
          FOR UPDATE
        `;
        if (!locked.length) throw new CustomError('Active House not found', 404);
        const house = await tx.house.findUnique({
          where: { id: houseId },
          select: { id: true, name: true, color: true, points: true },
        });
        if (house.points > MAX_HOUSE_POINTS - input.points) {
          throw new CustomError('House point total exceeds the supported limit', 409);
        }
        const [updated, entry] = await Promise.all([
          tx.house.update({
            where: { id: house.id },
            data: { points: { increment: input.points } },
            select: { id: true, name: true, color: true, points: true },
          }),
          tx.housePointEntry.create({
            data: {
              schoolId: identity.schoolId,
              houseId: house.id,
              actorUserId: identity.userId,
              points: input.points,
              reason: input.reason,
              idempotencyKey,
              requestHash: hash,
            },
            select: pointEntrySelect,
          }),
        ]);
        await audit(tx, {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'UPDATE',
          entityType: 'House',
          entityId: house.id,
          after: {
            pointsAdded: input.points,
            totalPoints: updated.points,
            reason: input.reason,
            growthImpact: 'NONE',
          },
          source: 'house-cup-culture-points',
        });
        return {
          house: publicHouse(updated),
          entry,
          growthImpact: 'NONE',
          idempotentReplay: false,
        };
      });
    try {
      return await execute();
    } catch (error) {
      if (error?.code !== 'P2002') throw error;
      return execute();
    }
  }

  static async featureLeader(studentId, input, actor, rawIdempotencyKey) {
    const identity = identityFor(actor, 'honour-board:manage');
    if (!identity.permissions.includes('wall:manage')) {
      throw new CustomError('School Wall management permission is required', 403);
    }
    await assertEnabled(prisma, identity.schoolId);
    const idempotencyKey = idempotencyKeyFor(rawIdempotencyKey);
    const leaderboard = await currentLeaderboard(identity.schoolId);
    if (!leaderboard.cycle || leaderboard.cycle.id !== input.cycleId) {
      throw new CustomError('Current-cycle Growth leaderboard not found', 404);
    }
    const leader = leaderboard.leaders.find((item) => item.studentId === studentId);
    if (!leader) throw new CustomError('Student is not a current Top Growth Leader', 404);
    const hash = requestHash({ cycleId: input.cycleId, studentId });

    const entry = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`honour-board:${input.cycleId}:${studentId}`}, 0))`;
      const keyReplay = await tx.honourBoardEntry.findFirst({
        where: { featuredByUserId: identity.userId, featureIdempotencyKey: idempotencyKey },
        select: featureEntrySelect,
      });
      if (
        keyReplay &&
        (keyReplay.cycleId !== input.cycleId ||
          keyReplay.studentId !== studentId ||
          keyReplay.featureRequestHash !== hash)
      ) {
        throw new CustomError('Idempotency-Key was already used for another recognition', 409);
      }
      if (keyReplay) return keyReplay;

      const existing = await tx.honourBoardEntry.findFirst({
        where: { cycleId: input.cycleId, type: TOP_GROWTH_LEADER, studentId },
        select: featureEntrySelect,
      });
      if (existing) {
        if (existing.featureRequestHash && existing.featureRequestHash !== hash) {
          throw new CustomError('This Growth leader already has another recognition request', 409);
        }
        if (
          !existing.featureRequestHash ||
          !existing.featureIdempotencyKey ||
          !existing.featuredByUserId
        ) {
          return tx.honourBoardEntry.update({
            where: { id: existing.id },
            data: {
              featuredByUserId: identity.userId,
              featureIdempotencyKey: idempotencyKey,
              featureRequestHash: hash,
            },
            select: featureEntrySelect,
          });
        }
        return existing;
      }
      return tx.honourBoardEntry.create({
        data: {
          cycleId: input.cycleId,
          studentId,
          type: TOP_GROWTH_LEADER,
          score: leader.score,
          featuredByUserId: identity.userId,
          featureIdempotencyKey: idempotencyKey,
          featureRequestHash: hash,
        },
        select: featureEntrySelect,
      });
    });

    if (entry.wallPost) {
      return {
        recognition: {
          entryId: entry.id,
          cycleId: entry.cycleId,
          studentId: entry.studentId,
          ...featureState(entry),
        },
        idempotentReplay: true,
      };
    }

    const recognitionCopy = growthLeaderRecognitionCopy({
      fullName: leader.fullName,
      cycleNumber: leaderboard.cycle.cycleNumber,
    });
    const wall = await WallService.createPost(
      {
        contentType: 'ADMIN_POST',
        ...recognitionCopy,
        media: [],
        studentUserIds: [leader.userId],
      },
      actor,
      `honour-board-${entry.id}`,
    );
    const recognizedAt = wall.post.status === 'PUBLISHED' ? wall.post.publishedAt : null;
    const linked = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "honour_board_entries" WHERE "id" = ${entry.id}::uuid FOR UPDATE`;
      const current = await tx.honourBoardEntry.findUnique({
        where: { id: entry.id },
        select: featureEntrySelect,
      });
      if (current.wallPost) {
        if (current.wallPost.id !== wall.post.id) {
          throw new CustomError('Growth leader recognition already links another Wall post', 409);
        }
        return { recognition: current, idempotentReplay: true };
      }
      const recognition = await tx.honourBoardEntry.update({
        where: { id: entry.id },
        data: {
          wallPostId: wall.post.id,
          featured: wall.post.status === 'PUBLISHED',
          featuredAt: recognizedAt,
        },
        select: featureEntrySelect,
      });
      await audit(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'CREATE',
        entityType: 'HonourBoardEntry',
        entityId: entry.id,
        after: {
          cycleId: entry.cycleId,
          studentId: entry.studentId,
          wallPostId: wall.post.id,
          wallStatus: wall.post.status,
          autoPublished: false,
        },
        source: 'honour-board-growth-recognition',
      });
      return { recognition, idempotentReplay: false };
    });
    return {
      recognition: {
        entryId: linked.recognition.id,
        cycleId: linked.recognition.cycleId,
        studentId: linked.recognition.studentId,
        ...featureState(linked.recognition),
      },
      idempotentReplay: wall.idempotentReplay || linked.idempotentReplay,
    };
  }
}
