import crypto from 'node:crypto';
import { CustomError } from '@/services/core/CustomResponse.js';

export const VERIFIED_ACHIEVEMENT_HOUSE_POINTS = 10;

const MAX_HOUSE_POINTS = 2_147_483_647;
const ACHIEVEMENT_SOURCE_TYPE = 'ACHIEVEMENT';

const requestHash = ({ schoolId, houseId, achievementId, points }) =>
  crypto
    .createHash('sha256')
    .update(JSON.stringify({ schoolId, houseId, achievementId, points }))
    .digest('hex');

const activeMembershipAt = (at) => ({
  startsOn: { lte: at },
  OR: [{ endsOn: null }, { endsOn: { gte: at } }],
});

export const awardVerifiedAchievementHousePoints = async (
  client,
  { schoolId, studentId, achievementId, actorUserId, verifiedAt },
) => {
  const feature = await client.featureFlag.findUnique({
    where: { schoolId_key: { schoolId, key: 'houseCup.enabled' } },
    select: { enabled: true },
  });
  if (!feature?.enabled) return { awarded: false, reason: 'FEATURE_DISABLED' };

  const memberships = await client.studentHouseMembership.findMany({
    where: {
      studentId,
      ...activeMembershipAt(verifiedAt),
      student: { schoolId },
      house: { schoolId, isActive: true },
    },
    orderBy: [{ startsOn: 'desc' }, { id: 'asc' }],
    take: 2,
    select: { houseId: true },
  });
  if (memberships.length === 0) return { awarded: false, reason: 'NO_CURRENT_MEMBERSHIP' };
  if (memberships.length > 1) return { awarded: false, reason: 'AMBIGUOUS_CURRENT_MEMBERSHIP' };

  const sourceKey = {
    schoolId,
    sourceType: ACHIEVEMENT_SOURCE_TYPE,
    sourceId: achievementId,
  };
  const existing = await client.housePointEntry.findUnique({
    where: { schoolId_sourceType_sourceId: sourceKey },
    select: { id: true, houseId: true, points: true },
  });
  if (existing) {
    return {
      awarded: true,
      idempotentReplay: true,
      entryId: existing.id,
      houseId: existing.houseId,
      points: existing.points,
    };
  }

  const houseId = memberships[0].houseId;
  const locked = await client.$queryRaw`
    SELECT "id", "points"
    FROM "houses"
    WHERE "id" = ${houseId}::uuid
      AND "schoolId" = ${schoolId}::uuid
      AND "isActive" = TRUE
    FOR UPDATE
  `;
  if (!locked.length) return { awarded: false, reason: 'HOUSE_UNAVAILABLE' };
  if (locked[0].points > MAX_HOUSE_POINTS - VERIFIED_ACHIEVEMENT_HOUSE_POINTS) {
    throw new CustomError('House point total exceeds the supported limit', 409);
  }

  const hash = requestHash({
    schoolId,
    houseId,
    achievementId,
    points: VERIFIED_ACHIEVEMENT_HOUSE_POINTS,
  });
  const [house, entry] = await Promise.all([
    client.house.update({
      where: { id: houseId },
      data: { points: { increment: VERIFIED_ACHIEVEMENT_HOUSE_POINTS } },
      select: { id: true, points: true },
    }),
    client.housePointEntry.create({
      data: {
        schoolId,
        houseId,
        actorUserId,
        sourceType: ACHIEVEMENT_SOURCE_TYPE,
        sourceId: achievementId,
        points: VERIFIED_ACHIEVEMENT_HOUSE_POINTS,
        reason: 'Verified achievement culture award',
        idempotencyKey: `achievement:${achievementId}`,
        requestHash: hash,
      },
      select: { id: true },
    }),
  ]);
  await client.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action: 'UPDATE',
      entityType: 'House',
      entityId: houseId,
      after: {
        pointsAdded: VERIFIED_ACHIEVEMENT_HOUSE_POINTS,
        totalPoints: house.points,
        sourceAchievementId: achievementId,
        growthImpact: 'NONE',
      },
      metadata: { source: 'achievement-verification-house-award' },
    },
  });
  return {
    awarded: true,
    idempotentReplay: false,
    entryId: entry.id,
    houseId,
    points: VERIFIED_ACHIEVEMENT_HOUSE_POINTS,
  };
};
