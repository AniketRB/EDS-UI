import crypto from 'node:crypto';
import { prisma } from '@/config/app.config.js';
import {
  mediaAssetSelect,
  resolveOwnedMediaAsset,
  vaultBackedUrl,
} from '@/domain/media/mediaVaultAsset.js';
import { authorizeSchoolAccess, SCHOOL_ACCESS_MODES } from '@/domain/tenant/schoolAccess.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { awardVerifiedAchievementHousePoints } from '@/services/v1/housePointAward.service.js';

const CONSECUTIVE_VERIFICATION_LIMIT = 4;

const identityFor = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
  permissions: actor?.permissions ?? [],
});

const assertTenantIdentity = (actor) => {
  const identity = identityFor(actor);
  if (!identity.userId || !identity.schoolId || identity.kind === 'SYSTEM_ADMIN') {
    throw new CustomError('A school tenant context is required', 403);
  }
  return identity;
};

const categoryConfigurationIdentity = (actor, selectedSchoolId) => {
  if (!selectedSchoolId) {
    return {
      ...assertTenantIdentity(actor),
      auditSource: 'achievement-category-configuration',
    };
  }
  const access = authorizeSchoolAccess({
    actor,
    requestedSchoolId: selectedSchoolId,
    mode: SCHOOL_ACCESS_MODES.SYSTEM_ADMIN_SELECTED_SCHOOL,
  });
  return {
    userId: access.actorUserId,
    schoolId: access.schoolId,
    kind: 'SYSTEM_ADMIN',
    permissions: actor?.permissions ?? [],
    auditSource: 'system-admin-achievement-category-configuration',
  };
};

const requireWritableCategorySchool = async (tx, schoolId) => {
  const school = await tx.school.findUnique({
    where: { id: schoolId },
    select: { status: true },
  });
  if (!school) throw new CustomError('School not found', 404);
  if (school.status === 'ARCHIVED') {
    throw new CustomError('Archived school configuration is read-only', 409);
  }
};

const activeAt = (at = new Date()) => {
  const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  return {
    AND: [
      { OR: [{ startsOn: null }, { startsOn: { lte: day } }] },
      { OR: [{ endsOn: null }, { endsOn: { gte: day } }] },
    ],
  };
};

const normalizeKey = (value) => String(value ?? '').trim();
const categorySlug = (value) =>
  String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);

const toCategory = (category) => ({
  ...category,
  growthWeight: Number(category.growthWeight),
});

const assertCategoryRange = ({ minPoints, maxPoints }) => {
  if (maxPoints < minPoints) {
    throw new CustomError('Maximum points must be at least minimum points', 400);
  }
};
const requestHash = (input) =>
  crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        studentUserId: input.studentUserId ?? null,
        title: input.title,
        categoryId: input.categoryId,
        description: input.description ?? null,
        evidenceAssetId: input.evidenceAssetId,
      }),
    )
    .digest('hex');

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const achievementSelect = {
  id: true,
  title: true,
  category: true,
  categoryId: true,
  categoryMinPoints: true,
  categoryMaxPoints: true,
  categoryGrowthWeight: true,
  awardedPoints: true,
  description: true,
  evidenceUrl: true,
  evidenceAsset: { select: mediaAssetSelect },
  status: true,
  createdAt: true,
  updatedAt: true,
  verifiedAt: true,
  student: {
    select: {
      id: true,
      userId: true,
      admissionNo: true,
      user: { select: { fullName: true, avatarUrl: true } },
    },
  },
  classSection: { select: { id: true, displayName: true, academicYearId: true } },
  submittedBy: { select: { id: true, fullName: true, kind: true } },
  loggedBy: { select: { id: true, user: { select: { id: true, fullName: true } } } },
  verifiedBy: { select: { id: true, user: { select: { id: true, fullName: true } } } },
  secondApprover: { select: { id: true, fullName: true, kind: true } },
};

const toAchievement = ({ evidenceAsset, ...achievement }) => ({
  ...achievement,
  evidenceUrl: vaultBackedUrl(achievement.evidenceUrl, evidenceAsset),
  evidence: evidenceAsset ?? null,
});

const toOwnAchievement = (rawAchievement) => {
  const achievement = toAchievement(rawAchievement);
  return {
    id: achievement.id,
    title: achievement.title,
    category: achievement.category,
    categoryId: achievement.categoryId,
    pointRange:
      achievement.categoryMinPoints === null
        ? null
        : {
            min: achievement.categoryMinPoints,
            max: achievement.categoryMaxPoints,
          },
    growthWeight:
      achievement.categoryGrowthWeight === null ? null : Number(achievement.categoryGrowthWeight),
    awardedPoints: achievement.awardedPoints,
    description: achievement.description,
    evidenceUrl: achievement.evidenceUrl,
    displayStatus:
      achievement.status === 'DECLINED'
        ? 'NOT_VERIFIED'
        : achievement.status === 'NEEDS_SECOND_APPROVAL'
          ? 'ADDITIONAL_REVIEW'
          : achievement.status === 'SUBMITTED'
            ? 'UNDER_REVIEW'
            : 'VERIFIED',
    createdAt: achievement.createdAt,
    updatedAt: achievement.updatedAt,
    verifiedAt: achievement.verifiedAt,
    classSection: achievement.classSection
      ? {
          id: achievement.classSection.id,
          displayName: achievement.classSection.displayName,
        }
      : null,
    submittedBy: {
      fullName: achievement.submittedBy.fullName,
      kind: achievement.submittedBy.kind,
    },
  };
};

const createFirstAchievementMilestone = async (client, achievement) => {
  await client.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`achievement-milestone:${achievement.student.id}`}, 0))`;
  const existing = await client.badgeAward.findFirst({
    where: { studentId: achievement.student.id, type: 'FIRST_ACHIEVEMENT_UPLOADED' },
    select: { id: true },
  });
  if (existing) return false;
  await client.badgeAward.create({
    data: {
      studentId: achievement.student.id,
      type: 'FIRST_ACHIEVEMENT_UPLOADED',
      label: 'Portfolio started',
      visibility: 'SCHOOL',
      permanent: true,
      metadata: { sourceAchievementId: achievement.id },
    },
  });
  return true;
};

const getCurrentStudent = async (client, identity, requestedStudentUserId) => {
  if (identity.kind === 'STUDENT' && requestedStudentUserId) {
    throw new CustomError('Students cannot choose an achievement owner', 400);
  }
  if (identity.kind === 'TEACHER' && !requestedStudentUserId) {
    throw new CustomError('A student is required for teacher-submitted achievements', 400);
  }
  if (!['STUDENT', 'TEACHER'].includes(identity.kind)) {
    throw new CustomError('Student or Class Teacher achievement submission is required', 403);
  }
  const student = await client.studentProfile.findFirst({
    where: {
      schoolId: identity.schoolId,
      user: {
        id: identity.kind === 'STUDENT' ? identity.userId : requestedStudentUserId,
        schoolId: identity.schoolId,
        kind: 'STUDENT',
        status: 'ACTIVE',
      },
    },
    select: {
      id: true,
      userId: true,
      enrollments: {
        where: { isCurrent: true },
        take: 1,
        select: { classSectionId: true, academicYearId: true },
      },
    },
  });
  const enrollment = student?.enrollments[0];
  if (!student || !enrollment) throw new CustomError('A current active student is required', 404);
  return { ...student, ...enrollment };
};

const getTeacherProfile = async (client, identity) => {
  const teacher = await client.teacherProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { kind: 'TEACHER', status: 'ACTIVE' },
    },
    select: { id: true, userId: true },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);
  return teacher;
};

const assertClassTeacher = async (client, identity, classSectionId, at = new Date()) => {
  const teacher = await getTeacherProfile(client, identity);
  const assignment = await client.teacherAssignment.findFirst({
    where: {
      teacherId: teacher.id,
      classSectionId,
      role: 'CLASS_TEACHER',
      classSection: { schoolId: identity.schoolId, isActive: true },
      ...activeAt(at),
    },
    select: { id: true },
  });
  if (!assignment) {
    throw new CustomError('Only the current Class Teacher can manage this achievement', 403);
  }
  return teacher;
};

const currentClassTeacherUserIds = async (client, schoolId, classSectionId) => {
  const assignments = await client.teacherAssignment.findMany({
    where: {
      classSectionId,
      role: 'CLASS_TEACHER',
      classSection: { schoolId, isActive: true },
      teacher: { schoolId, user: { status: 'ACTIVE', kind: 'TEACHER' } },
      ...activeAt(),
    },
    select: { teacher: { select: { userId: true } } },
  });
  return [...new Set(assignments.map(({ teacher }) => teacher.userId))];
};

const auditAchievement = (client, { schoolId, actorUserId, action, achievement, after, source }) =>
  client.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action,
      entityType: 'Achievement',
      entityId: achievement.id,
      after,
      metadata: { source },
    },
  });

const findSubmissionReplay = async (identity, idempotencyKey, expectedHash) => {
  const existing = await prisma.achievement.findFirst({
    where: { submittedByUserId: identity.userId, idempotencyKey },
    select: { ...achievementSelect, requestHash: true },
  });
  if (!existing) return null;
  if (existing.requestHash !== expectedHash) {
    throw new CustomError('Idempotency-Key was already used for another achievement', 409);
  }
  const { requestHash: _requestHash, ...achievement } = existing;
  return { achievement: toOwnAchievement(achievement), idempotentReplay: true };
};

const currentCycle = async (client, schoolId, academicYearId, at = new Date()) => {
  const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  return client.growthCycle.findFirst({
    where: {
      schoolId,
      academicYearId,
      status: { in: ['OPEN', 'FROZEN', 'COMPUTED'] },
      startsOn: { lte: day },
      endsOn: { gte: day },
    },
    select: { id: true, status: true },
  });
};

const createFinalReviewNotification = async (client, schoolId, achievement, approved) =>
  client.notification.create({
    data: {
      schoolId,
      category: 'TEACHER_UPDATE',
      title: approved ? 'Achievement verified' : 'Achievement update',
      body: approved
        ? 'Your achievement was verified and will contribute in the next Growth cycle.'
        : 'Your achievement was not verified. You may submit clearer evidence in a new entry.',
      sourceType: 'ACHIEVEMENT_REVIEW',
      sourceId: achievement.id,
      recipients: { create: { studentId: achievement.student.id } },
    },
  });

const finalizeVerification = async (
  client,
  { identity, achievement, verifiedByTeacherId, awardedPoints, secondApproverUserId = null },
) => {
  const verifiedAt = new Date();
  const updated = await client.achievement.update({
    where: { id: achievement.id },
    data: {
      status: 'VERIFIED',
      verifiedByTeacherId,
      secondApproverUserId,
      verifiedAt,
      awardedPoints,
    },
    select: achievementSelect,
  });
  const cycle = updated.classSection
    ? await currentCycle(client, identity.schoolId, updated.classSection.academicYearId, verifiedAt)
    : null;
  const growthContribution =
    Math.round(
      (Number(updated.awardedPoints) / Number(updated.categoryMaxPoints)) *
        Number(updated.categoryGrowthWeight) *
        100,
    ) / 100;
  await client.activityEvent.create({
    data: {
      schoolId: identity.schoolId,
      studentId: updated.student.id,
      cycleId: cycle?.status === 'OPEN' ? cycle.id : null,
      type: 'ACHIEVEMENT_VERIFIED',
      sourceType: 'ACHIEVEMENT',
      sourceId: updated.id,
      points: updated.awardedPoints,
      participationUnits: 1,
      reason: `Verified achievement · ${updated.category}`,
      metadata: {
        categoryId: updated.categoryId,
        categoryName: updated.category,
        minimumPoints: updated.categoryMinPoints,
        maximumPoints: updated.categoryMaxPoints,
        growthWeight: Number(updated.categoryGrowthWeight),
        growthContribution,
        growthDimension: 'PART',
      },
    },
  });
  await awardVerifiedAchievementHousePoints(client, {
    schoolId: identity.schoolId,
    studentId: updated.student.id,
    achievementId: updated.id,
    actorUserId: identity.userId,
    verifiedAt,
  });
  await createFinalReviewNotification(client, identity.schoolId, updated, true);
  return updated;
};

const consecutiveVerifierCount = async (client, studentId, teacherId) => {
  const recent = await client.achievement.findMany({
    where: { studentId, status: 'VERIFIED', verifiedByTeacherId: { not: null } },
    orderBy: [{ verifiedAt: 'desc' }, { id: 'desc' }],
    take: CONSECUTIVE_VERIFICATION_LIMIT + 1,
    select: { verifiedByTeacherId: true },
  });
  let count = 0;
  for (const row of recent) {
    if (row.verifiedByTeacherId !== teacherId) break;
    count += 1;
  }
  return count;
};

const requireSecondApproval = async (client, { identity, achievement, teacher, awardedPoints }) => {
  const updated = await client.achievement.update({
    where: { id: achievement.id },
    data: { status: 'NEEDS_SECOND_APPROVAL', verifiedByTeacherId: teacher.id, awardedPoints },
    select: achievementSelect,
  });
  const cycle = updated.classSection
    ? await currentCycle(client, identity.schoolId, updated.classSection.academicYearId)
    : null;
  if (cycle) {
    await client.anomalyFlag.upsert({
      where: {
        cycleId_type_subjectType_subjectId: {
          cycleId: cycle.id,
          type: 'ACHIEVEMENT_CONSECUTIVE_VERIFIER',
          subjectType: 'STUDENT',
          subjectId: updated.student.id,
        },
      },
      create: {
        cycleId: cycle.id,
        type: 'ACHIEVEMENT_CONSECUTIVE_VERIFIER',
        subjectType: 'STUDENT',
        subjectId: updated.student.id,
        details: {
          teacherUserId: identity.userId,
          consecutiveVerifications: CONSECUTIVE_VERIFICATION_LIMIT,
          achievementId: updated.id,
        },
      },
      update: {
        resolvedAt: null,
        resolvedByUserId: null,
        resolutionReason: null,
        details: {
          teacherUserId: identity.userId,
          consecutiveVerifications: CONSECUTIVE_VERIFICATION_LIMIT,
          achievementId: updated.id,
        },
      },
    });
  }
  const admins = await client.user.findMany({
    where: {
      schoolId: identity.schoolId,
      status: 'ACTIVE',
      kind: { in: ['PRINCIPAL', 'SCHOOL_ADMIN'] },
    },
    select: { id: true },
  });
  if (admins.length > 0) {
    await client.notification.create({
      data: {
        schoolId: identity.schoolId,
        category: 'SYSTEM',
        title: 'Achievement co-sign required',
        body: 'An achievement requires an independent Class Teacher or administrator approval.',
        urgent: true,
        sourceType: 'ACHIEVEMENT_SECOND_APPROVAL',
        sourceId: updated.id,
        recipients: { create: admins.map(({ id: userId }) => ({ userId })) },
      },
    });
  }
  return updated;
};

export class AchievementService {
  static async listCategories(query, actor, selectedSchoolId) {
    const identity = selectedSchoolId
      ? categoryConfigurationIdentity(actor, selectedSchoolId)
      : assertTenantIdentity(actor);
    const mayReadConfiguration =
      selectedSchoolId ||
      identity.permissions.includes('config:read') ||
      identity.permissions.includes('config:manage');
    if (query.includeInactive && !mayReadConfiguration) {
      throw new CustomError('School configuration permission is required', 403);
    }
    if (selectedSchoolId) {
      const school = await prisma.school.findUnique({
        where: { id: identity.schoolId },
        select: { id: true },
      });
      if (!school) throw new CustomError('School not found', 404);
    }
    const categories = await prisma.achievementCategory.findMany({
      where: {
        schoolId: identity.schoolId,
        ...(query.includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        slug: true,
        minPoints: true,
        maxPoints: true,
        growthWeight: true,
        isActive: true,
        sortOrder: true,
      },
    });
    return { items: categories.map(toCategory) };
  }

  static async createCategory(input, actor, selectedSchoolId) {
    const identity = categoryConfigurationIdentity(actor, selectedSchoolId);
    if (!selectedSchoolId && !identity.permissions.includes('config:manage')) {
      throw new CustomError('School configuration permission is required', 403);
    }
    assertCategoryRange(input);
    const slugBase = categorySlug(input.name);
    if (!slugBase) throw new CustomError('A category name is required', 400);
    try {
      return await prisma.$transaction(async (tx) => {
        await requireWritableCategorySchool(tx, identity.schoolId);
        const category = await tx.achievementCategory.create({
          data: { ...input, schoolId: identity.schoolId, slug: slugBase },
        });
        await tx.auditLog.create({
          data: {
            schoolId: identity.schoolId,
            actorUserId: identity.userId,
            action: 'CREATE',
            entityType: 'AchievementCategory',
            entityId: category.id,
            after: toCategory(category),
            metadata: { source: identity.auditSource },
          },
        });
        return { category: toCategory(category) };
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        throw new CustomError('An achievement category with this name already exists', 409);
      }
      throw error;
    }
  }

  static async updateCategory(categoryId, input, actor, selectedSchoolId) {
    const identity = categoryConfigurationIdentity(actor, selectedSchoolId);
    if (!selectedSchoolId && !identity.permissions.includes('config:manage')) {
      throw new CustomError('School configuration permission is required', 403);
    }
    return prisma.$transaction(async (tx) => {
      await requireWritableCategorySchool(tx, identity.schoolId);
      const existing = await tx.achievementCategory.findFirst({
        where: { id: categoryId, schoolId: identity.schoolId },
      });
      if (!existing) throw new CustomError('Achievement category not found', 404);
      if (input.name) {
        const duplicate = await tx.achievementCategory.findFirst({
          where: {
            schoolId: identity.schoolId,
            id: { not: existing.id },
            name: { equals: input.name, mode: 'insensitive' },
          },
          select: { id: true },
        });
        if (duplicate) throw new CustomError('An achievement category with this name exists', 409);
      }
      const desired = {
        minPoints: input.minPoints ?? existing.minPoints,
        maxPoints: input.maxPoints ?? existing.maxPoints,
      };
      assertCategoryRange(desired);
      const updated = await tx.achievementCategory.update({
        where: { id: existing.id },
        data: input,
      });
      await tx.auditLog.create({
        data: {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'UPDATE',
          entityType: 'AchievementCategory',
          entityId: updated.id,
          before: toCategory(existing),
          after: toCategory(updated),
          metadata: { source: identity.auditSource },
        },
      });
      return { category: toCategory(updated) };
    });
  }

  static async submit(input, actor, rawIdempotencyKey) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('achievement:submit')) {
      throw new CustomError('Achievement submission permission is required', 403);
    }
    const idempotencyKey = normalizeKey(rawIdempotencyKey);
    if (!idempotencyKey || idempotencyKey.length > 160) {
      throw new CustomError('A valid Idempotency-Key header is required', 400);
    }
    const expectedHash = requestHash(input);
    const replay = await findSubmissionReplay(identity, idempotencyKey, expectedHash);
    if (replay) return replay;

    try {
      return await prisma.$transaction(async (tx) => {
        const student = await getCurrentStudent(tx, identity, input.studentUserId);
        const category = await tx.achievementCategory.findFirst({
          where: { id: input.categoryId, schoolId: identity.schoolId, isActive: true },
        });
        if (!category) throw new CustomError('Select an active school achievement category', 409);
        await resolveOwnedMediaAsset(tx, {
          schoolId: identity.schoolId,
          userId: identity.userId,
          assetId: input.evidenceAssetId,
        });
        const teacher =
          identity.kind === 'TEACHER'
            ? await assertClassTeacher(tx, identity, student.classSectionId)
            : null;
        const achievement = await tx.achievement.create({
          data: {
            studentId: student.id,
            classSectionId: student.classSectionId,
            submittedByUserId: identity.userId,
            loggedByTeacherId: teacher?.id ?? null,
            idempotencyKey,
            requestHash: expectedHash,
            title: input.title,
            category: category.name,
            categoryId: category.id,
            categoryMinPoints: category.minPoints,
            categoryMaxPoints: category.maxPoints,
            categoryGrowthWeight: category.growthWeight,
            description: input.description ?? null,
            evidenceAssetId: input.evidenceAssetId,
          },
          select: achievementSelect,
        });
        const portfolioStarted = await createFirstAchievementMilestone(tx, achievement);
        const teacherUserIds = await currentClassTeacherUserIds(
          tx,
          identity.schoolId,
          student.classSectionId,
        );
        const recipients = [
          { studentId: student.id },
          ...teacherUserIds
            .filter((userId) => userId !== identity.userId)
            .map((userId) => ({ userId })),
        ];
        await tx.notification.create({
          data: {
            schoolId: identity.schoolId,
            category: 'TEACHER_UPDATE',
            title: portfolioStarted ? 'Portfolio started' : 'Achievement submitted',
            body: portfolioStarted
              ? 'A first evidence-backed achievement is ready for Class Teacher verification.'
              : 'An evidence-backed achievement is ready for Class Teacher verification.',
            sourceType: 'ACHIEVEMENT_SUBMITTED',
            sourceId: achievement.id,
            recipients: { create: recipients },
          },
        });
        await auditAchievement(tx, {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'CREATE',
          achievement,
          after: {
            id: achievement.id,
            studentUserId: student.userId,
            classSectionId: student.classSectionId,
            status: achievement.status,
            hasEvidence: true,
            portfolioStarted,
          },
          source: 'achievement-submission',
        });
        return {
          achievement: toOwnAchievement(achievement),
          idempotentReplay: false,
        };
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        const concurrentReplay = await findSubmissionReplay(identity, idempotencyKey, expectedHash);
        if (concurrentReplay) return concurrentReplay;
      }
      throw error;
    }
  }

  static async listOwn(query, actor) {
    const identity = assertTenantIdentity(actor);
    if (identity.kind !== 'STUDENT') throw new CustomError('Student access is required', 403);
    const student = await prisma.studentProfile.findFirst({
      where: { userId: identity.userId, schoolId: identity.schoolId },
      select: { id: true },
    });
    if (!student) throw new CustomError('Student profile is unavailable', 403);
    const where = {
      studentId: student.id,
      classSection: { schoolId: identity.schoolId },
      ...(query.status === 'ALL' ? {} : { status: query.status }),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.achievement.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: achievementSelect,
      }),
      prisma.achievement.count({ where }),
    ]);
    return {
      items: items.map(toOwnAchievement),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async listVerification(query, actor) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('achievement:verify')) {
      throw new CustomError('Achievement verification permission is required', 403);
    }
    let classIds = [];
    let status = query.status;
    if (identity.kind === 'TEACHER') {
      const teacher = await getTeacherProfile(prisma, identity);
      const assignments = await prisma.teacherAssignment.findMany({
        where: {
          teacherId: teacher.id,
          role: 'CLASS_TEACHER',
          classSection: { schoolId: identity.schoolId, isActive: true },
          ...activeAt(),
        },
        select: { classSectionId: true },
      });
      classIds = assignments.map(({ classSectionId }) => classSectionId);
      if (classIds.length === 0) {
        throw new CustomError('Current Class Teacher access is required', 403);
      }
      if (query.classSectionId && !classIds.includes(query.classSectionId)) {
        throw new CustomError('Achievement verification class not found', 404);
      }
    } else if (['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)) {
      status = 'NEEDS_SECOND_APPROVAL';
      if (query.classSectionId) {
        const classSection = await prisma.classSection.findFirst({
          where: { id: query.classSectionId, schoolId: identity.schoolId },
          select: { id: true },
        });
        if (!classSection) throw new CustomError('Achievement verification class not found', 404);
        classIds = [classSection.id];
      }
    } else {
      throw new CustomError('Achievement verification access is required', 403);
    }
    const where = {
      classSection: { schoolId: identity.schoolId },
      ...(classIds.length > 0 ? { classSectionId: { in: classIds } } : {}),
      ...(status === 'ALL' ? {} : { status }),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.achievement.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: achievementSelect,
      }),
      prisma.achievement.count({ where }),
    ]);
    return {
      effectiveStatus: status,
      items: items.map(toAchievement),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async review(achievementId, input, actor) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('achievement:verify')) {
      throw new CustomError('Achievement verification permission is required', 403);
    }
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`achievement:${achievementId}`}, 0))`;
      const existing = await tx.achievement.findFirst({
        where: { id: achievementId, classSection: { schoolId: identity.schoolId } },
        select: achievementSelect,
      });
      if (!existing || !existing.classSection) throw new CustomError('Achievement not found', 404);

      let teacher = null;
      const isAdmin = ['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind);
      if (identity.kind === 'TEACHER') {
        teacher = await assertClassTeacher(tx, identity, existing.classSection.id);
      } else if (!isAdmin) {
        throw new CustomError('Achievement review access is required', 403);
      }

      if (['VERIFIED', 'DECLINED'].includes(existing.status)) {
        const matches =
          (input.action === 'APPROVE' && existing.status === 'VERIFIED') ||
          (input.action === 'DECLINE' && existing.status === 'DECLINED');
        if (!matches) throw new CustomError('Achievement was already reviewed', 409);
        const isOriginalVerifier = existing.verifiedBy?.user.id === identity.userId;
        const isSecondApprover = existing.secondApprover?.id === identity.userId;
        if (!isOriginalVerifier && !isSecondApprover) {
          throw new CustomError('Achievement was already reviewed', 409);
        }
        return { achievement: toAchievement(existing), idempotentReplay: true };
      }

      if (existing.status === 'SUBMITTED') {
        if (!teacher) {
          throw new CustomError('Initial verification belongs to the current Class Teacher', 403);
        }
        if (input.action === 'DECLINE') {
          const declined = await tx.achievement.update({
            where: { id: existing.id },
            data: { status: 'DECLINED', verifiedByTeacherId: teacher.id },
            select: achievementSelect,
          });
          await createFinalReviewNotification(tx, identity.schoolId, declined, false);
          await auditAchievement(tx, {
            schoolId: identity.schoolId,
            actorUserId: identity.userId,
            action: 'DECLINE',
            achievement: declined,
            after: {
              id: declined.id,
              status: declined.status,
              reasonTag: input.reason,
            },
            source: 'achievement-verification',
          });
          return { achievement: toAchievement(declined), idempotentReplay: false };
        }

        if (
          !Number.isInteger(input.awardedPoints) ||
          input.awardedPoints < existing.categoryMinPoints ||
          input.awardedPoints > existing.categoryMaxPoints
        ) {
          throw new CustomError(
            `Awarded points must be between ${existing.categoryMinPoints} and ${existing.categoryMaxPoints}`,
            400,
          );
        }

        const consecutive = await consecutiveVerifierCount(tx, existing.student.id, teacher.id);
        const reviewed =
          consecutive >= CONSECUTIVE_VERIFICATION_LIMIT
            ? await requireSecondApproval(tx, {
                identity,
                achievement: existing,
                teacher,
                awardedPoints: input.awardedPoints,
              })
            : await finalizeVerification(tx, {
                identity,
                achievement: existing,
                verifiedByTeacherId: teacher.id,
                awardedPoints: input.awardedPoints,
              });
        await auditAchievement(tx, {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'APPROVE',
          achievement: reviewed,
          after: {
            id: reviewed.id,
            status: reviewed.status,
            consecutivePriorVerifications: consecutive,
            secondApprovalRequired: reviewed.status === 'NEEDS_SECOND_APPROVAL',
            awardedPoints: reviewed.awardedPoints,
            categoryId: reviewed.categoryId,
          },
          source: 'achievement-verification',
        });
        return { achievement: toAchievement(reviewed), idempotentReplay: false };
      }

      if (existing.status !== 'NEEDS_SECOND_APPROVAL') {
        throw new CustomError('Achievement cannot be reviewed from its current state', 409);
      }
      if (existing.verifiedBy?.user.id === identity.userId) {
        throw new CustomError('The original verifier cannot provide the second approval', 403);
      }
      if (!teacher && !isAdmin) throw new CustomError('Independent approval is required', 403);

      let reviewed;
      if (input.action === 'DECLINE') {
        reviewed = await tx.achievement.update({
          where: { id: existing.id },
          data: {
            status: 'DECLINED',
            secondApproverUserId: identity.userId,
            verifiedAt: null,
          },
          select: achievementSelect,
        });
        await createFinalReviewNotification(tx, identity.schoolId, reviewed, false);
      } else {
        if (input.awardedPoints !== undefined && input.awardedPoints !== existing.awardedPoints) {
          throw new CustomError('The independent co-sign cannot change awarded points', 409);
        }
        reviewed = await finalizeVerification(tx, {
          identity,
          achievement: existing,
          verifiedByTeacherId: existing.verifiedBy.id,
          awardedPoints: existing.awardedPoints,
          secondApproverUserId: identity.userId,
        });
      }
      await auditAchievement(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: input.action === 'APPROVE' ? 'APPROVE' : 'DECLINE',
        achievement: reviewed,
        after: {
          id: reviewed.id,
          status: reviewed.status,
          secondApproval: true,
          reasonTag: input.action === 'DECLINE' ? input.reason : null,
          awardedPoints: reviewed.awardedPoints,
          categoryId: reviewed.categoryId,
        },
        source: 'achievement-secondary-approval',
      });
      return { achievement: toAchievement(reviewed), idempotentReplay: false };
    });
  }
}
