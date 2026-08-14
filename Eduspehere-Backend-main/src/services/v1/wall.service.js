import crypto from 'node:crypto';
import { formatInTimeZone } from 'date-fns-tz';
import { prisma } from '@/config/app.config.js';
import { getConfigDefinition } from '@/config/edusphere/config.registry.js';
import {
  mediaAssetSelect,
  resolveOwnedMediaAsset,
  vaultBackedUrl,
} from '@/domain/media/mediaVaultAsset.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import {
  buildNotificationAudience,
  STUDENT_NOTIFICATION_EVENTS,
} from '@/domain/notifications/notificationAudience.js';

const HOUR_MS = 60 * 60 * 1000;
const CONSENT_PURPOSE = 'SCHOOL_WALL';
const SOURCE_TYPES = Object.freeze({
  SPARK_PICK: 'SPARK_SELECTION',
  ECHO_HIGHLIGHT: 'ECHO',
  ASK_A_RESPONSE: 'SPARK_RESPONSE',
  ACHIEVEMENT: 'ACHIEVEMENT',
});
const TEACHER_CONTENT_TYPES = new Set([
  'SPARK_PICK',
  'ASK_A_RESPONSE',
  'TEACHER_POST',
  'PHOTO_GALLERY',
  'ACHIEVEMENT',
]);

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

const activeAt = (at = new Date()) => {
  const day = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  return {
    AND: [
      { OR: [{ startsOn: null }, { startsOn: { lte: day } }] },
      { OR: [{ endsOn: null }, { endsOn: { gte: day } }] },
    ],
  };
};

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const hashRequest = (input) =>
  crypto.createHash('sha256').update(JSON.stringify(input)).digest('hex');

const isoDate = (date) => date.toISOString().slice(0, 10);

const fridayFor = (weekStart) => {
  const friday = new Date(weekStart);
  friday.setUTCDate(friday.getUTCDate() + 4);
  return isoDate(friday);
};

const sparkPickBody = (responses) =>
  responses
    .map((response, index) => `${index + 1}. ${response.responseText.trim()}`)
    .join('\n\n')
    .slice(0, 5000);

const postSelect = {
  id: true,
  authorUserId: true,
  scope: true,
  contentType: true,
  title: true,
  body: true,
  media: true,
  status: true,
  public: true,
  consentFlag: true,
  reviewDeadlineAt: true,
  pinExpiry: true,
  publishedAt: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  sourceType: true,
  sourceId: true,
  classSection: { select: { id: true, displayName: true } },
  author: { select: { id: true, fullName: true, kind: true } },
  students: {
    select: {
      student: {
        select: {
          id: true,
          admissionNo: true,
          user: { select: { id: true, fullName: true, avatarUrl: true } },
        },
      },
    },
  },
  reviews: {
    orderBy: [{ reviewedAt: 'desc' }, { id: 'desc' }],
    take: 10,
    select: {
      id: true,
      action: true,
      note: true,
      reviewedAt: true,
      reviewer: { select: { id: true, fullName: true, kind: true } },
    },
  },
};

const consentSelect = {
  id: true,
  purpose: true,
  guardianName: true,
  evidenceUrl: true,
  evidenceAsset: { select: mediaAssetSelect },
  grantedAt: true,
  expiresAt: true,
  isCurrent: true,
  revokedAt: true,
  createdAt: true,
  student: {
    select: {
      id: true,
      admissionNo: true,
      user: { select: { id: true, fullName: true, avatarUrl: true } },
    },
  },
  recordedBy: { select: { id: true, fullName: true, kind: true } },
};

const toConsent = ({ evidenceAsset, ...consent }) => ({
  ...consent,
  evidenceUrl: vaultBackedUrl(consent.evidenceUrl, evidenceAsset),
  evidence: evidenceAsset ?? null,
});

const publicPostSelect = {
  id: true,
  contentType: true,
  title: true,
  body: true,
  media: true,
  publishedAt: true,
  pinExpiry: true,
  author: { select: { fullName: true, kind: true } },
  students: {
    select: {
      student: {
        select: {
          user: { select: { fullName: true, avatarUrl: true } },
        },
      },
    },
  },
};

const toInternalPost = (post) => ({
  ...post,
  students: post.students.map(({ student }) => student),
});

const toPublicPost = (post) => ({
  id: post.id,
  contentType: post.contentType,
  title: post.title,
  body: post.body,
  media: post.media ?? [],
  publishedAt: post.publishedAt,
  pinExpiry: post.pinExpiry,
  author: post.author ? { fullName: post.author.fullName, kind: post.author.kind } : null,
  students: post.students.map(({ student }) => ({
    fullName: student.user.fullName,
    avatarUrl: student.user.avatarUrl,
  })),
});

const wallFeatureKey = (scope) => (scope === 'CLASS' ? 'classWall.enabled' : 'schoolWall.enabled');

const assertWallEnabled = async (client, schoolId, scope = 'SCHOOL') => {
  const key = wallFeatureKey(scope);
  const feature = await client.featureFlag.findUnique({
    where: { schoolId_key: { schoolId, key } },
    select: { enabled: true },
  });
  if (!feature?.enabled) {
    throw new CustomError(
      `${scope === 'CLASS' ? 'Class' : 'School'} Wall is not enabled for this school`,
      404,
    );
  }
};

const enabledWallScopes = async (client, schoolId) => {
  const features = await client.featureFlag.findMany({
    where: { schoolId, key: { in: ['classWall.enabled', 'schoolWall.enabled'] }, enabled: true },
    select: { key: true },
  });
  const keys = new Set(features.map(({ key }) => key));
  return ['CLASS', 'SCHOOL'].filter((scope) => keys.has(wallFeatureKey(scope)));
};

const configNumber = async (client, schoolId, key) => {
  const [school, platform] = await Promise.all([
    client.configValue.findFirst({ where: { schoolId, key }, select: { value: true } }),
    client.configValue.findFirst({ where: { schoolId: null, key }, select: { value: true } }),
  ]);
  const value = Number(school?.value ?? platform?.value ?? getConfigDefinition(key)?.defaultValue);
  if (!Number.isFinite(value) || value <= 0)
    throw new CustomError(`Invalid Wall config: ${key}`, 409);
  return value;
};

const teacherAccess = async (client, identity) => {
  if (identity.kind !== 'TEACHER') throw new CustomError('Teacher Wall access is required', 403);
  const teacher = await client.teacherProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { status: 'ACTIVE', kind: 'TEACHER' },
    },
    select: { id: true },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);
  const [assignments, mappings] = await Promise.all([
    client.teacherAssignment.findMany({
      where: {
        teacherId: teacher.id,
        classSection: { schoolId: identity.schoolId, isActive: true },
        ...activeAt(),
      },
      select: { classSectionId: true, role: true },
    }),
    client.subjectTeacherMapping.findMany({
      where: {
        teacherId: teacher.id,
        classSubject: { classSection: { schoolId: identity.schoolId, isActive: true } },
        ...activeAt(),
      },
      select: { classSubject: { select: { classSectionId: true } } },
    }),
  ]);
  const classTeacherIds = new Set(
    assignments
      .filter((assignment) => assignment.role === 'CLASS_TEACHER')
      .map((assignment) => assignment.classSectionId),
  );
  const allClassIds = new Set([
    ...assignments.map((assignment) => assignment.classSectionId),
    ...mappings.map((mapping) => mapping.classSubject.classSectionId),
  ]);
  if (allClassIds.size === 0) throw new CustomError('Mapped teacher access is required', 403);
  return { classTeacherIds, allClassIds };
};

const resolveExplicitStudents = async (client, identity, userIds, teacherClasses) => {
  if (userIds.length === 0) return [];
  const students = await client.studentProfile.findMany({
    where: {
      schoolId: identity.schoolId,
      userId: { in: userIds },
      user: { status: 'ACTIVE', kind: 'STUDENT' },
      ...(teacherClasses
        ? {
            enrollments: {
              some: { isCurrent: true, classSectionId: { in: [...teacherClasses] } },
            },
          }
        : {}),
    },
    select: { id: true, userId: true },
  });
  if (students.length !== userIds.length) {
    throw new CustomError('One or more Wall students are unavailable', 404);
  }
  return students;
};

const resolveSourceStudents = async (client, identity, input, teacherClasses) => {
  const sourceType = SOURCE_TYPES[input.contentType] ?? null;
  if (sourceType && !input.sourceId) {
    throw new CustomError(`${input.contentType} requires a canonical source`, 400);
  }
  if (!sourceType && input.sourceId) {
    throw new CustomError(`${input.contentType} does not accept a source`, 400);
  }
  if (sourceType && input.studentUserIds.length > 0) {
    throw new CustomError('Source-backed Wall posts derive students server-side', 400);
  }
  if (!sourceType) {
    return {
      sourceType: null,
      sourceId: null,
      students: await resolveExplicitStudents(
        client,
        identity,
        input.studentUserIds,
        teacherClasses,
      ),
    };
  }

  if (sourceType === 'SPARK_SELECTION') {
    const selection = await client.sparkWallSelection.findFirst({
      where: {
        id: input.sourceId,
        classSection: { schoolId: identity.schoolId },
        namesRevealed: true,
        lockedAt: { not: null },
      },
      select: { id: true, classSectionId: true, responseIds: true },
    });
    if (!selection) throw new CustomError('Spark selection not found', 404);
    if (teacherClasses && !teacherClasses.has(selection.classSectionId)) {
      throw new CustomError('Spark selection not found', 404);
    }
    const responses = await client.sparkResponse.findMany({
      where: {
        id: { in: selection.responseIds },
        classSectionId: selection.classSectionId,
        selectedForWall: true,
      },
      select: { student: { select: { id: true, userId: true } } },
    });
    if (responses.length !== selection.responseIds.length) {
      throw new CustomError('Spark selection is incomplete', 409);
    }
    return {
      sourceType,
      sourceId: selection.id,
      classSectionId: selection.classSectionId,
      students: responses.map(({ student }) => student),
    };
  }

  if (sourceType === 'ECHO') {
    if (identity.kind === 'TEACHER') {
      throw new CustomError('Only administrators may elevate Echoes to the public Wall', 403);
    }
    const echo = await client.echo.findFirst({
      where: {
        id: input.sourceId,
        classSection: { schoolId: identity.schoolId },
        status: { in: ['APPROVED', 'FEATURED'] },
        schoolWideVisible: true,
      },
      select: {
        id: true,
        classSectionId: true,
        student: { select: { id: true, userId: true } },
      },
    });
    if (!echo) throw new CustomError('Echo source not found', 404);
    return {
      sourceType,
      sourceId: echo.id,
      classSectionId: echo.classSectionId,
      students: [echo.student],
    };
  }

  if (sourceType === 'SPARK_RESPONSE') {
    const response = await client.sparkResponse.findFirst({
      where: {
        id: input.sourceId,
        prompt: { schoolId: identity.schoolId },
        classSectionId: teacherClasses ? { in: [...teacherClasses] } : { not: null },
        status: { in: ['APPROVED', 'SELECTED_FOR_WALL'] },
      },
      select: {
        id: true,
        classSectionId: true,
        student: { select: { id: true, userId: true } },
      },
    });
    if (!response) throw new CustomError('Ask-a-Response source not found', 404);
    return {
      sourceType,
      sourceId: response.id,
      classSectionId: response.classSectionId,
      students: [response.student],
    };
  }

  const achievement = await client.achievement.findFirst({
    where: {
      id: input.sourceId,
      classSection: {
        schoolId: identity.schoolId,
        ...(teacherClasses ? { id: { in: [...teacherClasses] } } : {}),
      },
      status: 'VERIFIED',
    },
    select: {
      id: true,
      classSectionId: true,
      student: { select: { id: true, userId: true } },
    },
  });
  if (!achievement) throw new CustomError('Achievement source not found', 404);
  return {
    sourceType,
    sourceId: achievement.id,
    classSectionId: achievement.classSectionId,
    students: [achievement.student],
  };
};

const activeConsentStudentIds = async (client, schoolId, studentIds, now = new Date()) => {
  if (studentIds.length === 0) return new Set();
  const consents = await client.studentPublicationConsent.findMany({
    where: {
      schoolId,
      studentId: { in: studentIds },
      purpose: CONSENT_PURPOSE,
      isCurrent: true,
      grantedAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { studentId: true },
  });
  return new Set(consents.map((consent) => consent.studentId));
};

const allStudentsConsented = async (client, schoolId, students, now = new Date()) => {
  const ids = [...new Set(students.map((student) => student.id))];
  if (ids.length === 0) return true;
  const consented = await activeConsentStudentIds(client, schoolId, ids, now);
  return ids.every((id) => consented.has(id));
};

const auditWall = (
  client,
  { schoolId, actorUserId, action, entityType, entityId, after, source },
) =>
  client.auditLog.create({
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

const notifyReviewers = async (client, identity, postId) => {
  const reviewers = await client.user.findMany({
    where: {
      schoolId: identity.schoolId,
      status: 'ACTIVE',
      kind: { in: ['PRINCIPAL', 'SCHOOL_ADMIN'] },
      id: { not: identity.userId },
    },
    select: { id: true },
  });
  if (reviewers.length === 0) return;
  await client.notification.create({
    data: {
      schoolId: identity.schoolId,
      category: 'SCHOOL_NOTICE',
      title: 'School Wall review required',
      body: 'A School Wall post is ready for administrator review.',
      sourceType: 'WALL_REVIEW_REQUIRED',
      sourceId: postId,
      recipients: { create: reviewers.map(({ id: userId }) => ({ userId })) },
    },
  });
};

const notifySchoolPromotionReviewers = async (client, identity, postId, className) => {
  const reviewers = await client.user.findMany({
    where: {
      schoolId: identity.schoolId,
      status: 'ACTIVE',
      kind: { in: ['PRINCIPAL', 'SCHOOL_ADMIN'] },
      id: { not: identity.userId },
    },
    select: { id: true },
  });
  if (reviewers.length === 0) return;
  await client.notification.create({
    data: {
      schoolId: identity.schoolId,
      category: 'SCHOOL_NOTICE',
      title: 'Class Wall post available for promotion',
      body: `A new post from ${className} is live on the Class Wall and can be promoted to the School Wall.`,
      sourceType: 'CLASS_WALL_PROMOTION',
      sourceId: postId,
      recipients: { create: reviewers.map(({ id: userId }) => ({ userId })) },
    },
  });
};

const notifyPublishedWallAudience = async (
  client,
  { schoolId, postId, title, scope, classSectionId = null },
) => {
  const audienceSize = await client.studentProfile.count({
    where: {
      schoolId,
      user: { schoolId, kind: 'STUDENT', status: 'ACTIVE' },
      enrollments: {
        some: {
          isCurrent: true,
          classSection: {
            schoolId,
            isActive: true,
            ...(scope === 'CLASS' ? { id: classSectionId } : {}),
          },
        },
      },
    },
  });
  if (audienceSize === 0) return;
  await client.notification.create({
    data: {
      schoolId,
      category: 'SCHOOL_NOTICE',
      title: scope === 'CLASS' ? 'New Class Wall post' : 'New School Wall post',
      body: `“${title}” is now available on the ${scope === 'CLASS' ? 'Class' : 'School'} Wall.`,
      sourceType:
        scope === 'CLASS'
          ? STUDENT_NOTIFICATION_EVENTS.CLASS_WALL_PUBLISHED
          : STUDENT_NOTIFICATION_EVENTS.SCHOOL_WALL_PUBLISHED,
      sourceId: postId,
      audienceSize,
      ...buildNotificationAudience(
        scope === 'CLASS' ? { classSectionIds: [classSectionId] } : { allStudents: true },
      ),
    },
  });
};

const resolveOwnedMedia = async (client, identity, media) => {
  if (media.length === 0) return [];
  const assetIds = [...new Set(media.map(({ assetId }) => assetId))];
  if (assetIds.length !== media.length) {
    throw new CustomError('Each Media Vault image can be attached only once', 400);
  }
  const owned = await client.mediaLibraryItem.findMany({
    where: {
      schoolId: identity.schoolId,
      userId: identity.userId,
      assetId: { in: assetIds },
      asset: { kind: 'IMAGE' },
    },
    select: { asset: { select: { id: true, url: true } } },
  });
  const urls = new Map(owned.map(({ asset }) => [asset.id, asset.url]));
  if (urls.size !== assetIds.length) {
    throw new CustomError('One or more Media Vault images are unavailable', 404);
  }
  return media.map(({ assetId, alt }) => ({ assetId, url: urls.get(assetId), alt }));
};

export class WallService {
  static async createPost(input, actor, rawIdempotencyKey) {
    const identity = assertTenantIdentity(actor);
    if (
      !identity.permissions.includes('wall:submit') &&
      !identity.permissions.includes('wall:manage')
    ) {
      throw new CustomError('School Wall submission permission is required', 403);
    }
    await assertWallEnabled(prisma, identity.schoolId, input.scope);
    const idempotencyKey = String(rawIdempotencyKey ?? '').trim();
    if (!idempotencyKey || idempotencyKey.length > 160) {
      throw new CustomError('A valid Idempotency-Key header is required', 400);
    }
    if (input.contentType === 'PHOTO_GALLERY' && input.media.length === 0) {
      throw new CustomError('Photo Gallery posts require at least one image', 400);
    }
    if (input.pinExpiry && input.pinExpiry <= new Date()) {
      throw new CustomError('Pin expiry must be in the future', 400);
    }
    const expectedHash = hashRequest(input);
    const replay = await prisma.wallPost.findFirst({
      where: { authorUserId: identity.userId, idempotencyKey },
      select: { ...postSelect, requestHash: true },
    });
    if (replay) {
      if (replay.requestHash !== expectedHash) {
        throw new CustomError('Idempotency-Key was already used for another Wall post', 409);
      }
      const { requestHash: _hash, ...post } = replay;
      return { post: toInternalPost(post), idempotentReplay: true };
    }

    let mappedClasses = null;
    if (identity.kind === 'TEACHER') {
      if (!TEACHER_CONTENT_TYPES.has(input.contentType)) {
        throw new CustomError('This School Wall content type requires administrator access', 403);
      }
      const access = await teacherAccess(prisma, identity);
      mappedClasses =
        input.contentType === 'SPARK_PICK' || input.contentType === 'ACHIEVEMENT'
          ? access.classTeacherIds
          : access.allClassIds;
      if (input.scope !== 'CLASS' || !input.classSectionId) {
        throw new CustomError('Teachers publish to an associated Class Wall first', 403);
      }
      if (!mappedClasses.has(input.classSectionId)) {
        throw new CustomError('Associated Class Wall not found', 404);
      }
    } else if (!['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)) {
      throw new CustomError('School Wall submission access is required', 403);
    }
    if (input.scope === 'CLASS' && input.classSectionId) {
      const classSection = await prisma.classSection.findFirst({
        where: { id: input.classSectionId, schoolId: identity.schoolId, isActive: true },
        select: { id: true, displayName: true },
      });
      if (!classSection) throw new CustomError('Class Wall not found', 404);
    }
    if (input.contentType === 'ADMIN_POST' && identity.kind === 'TEACHER') {
      throw new CustomError('Administrator Wall access is required', 403);
    }
    const resolved = await resolveSourceStudents(prisma, identity, input, mappedClasses);
    if (
      input.scope === 'CLASS' &&
      resolved.classSectionId &&
      resolved.classSectionId !== input.classSectionId
    ) {
      throw new CustomError('The selected source belongs to a different Class Wall', 409);
    }
    const students = [
      ...new Map(resolved.students.map((student) => [student.id, student])).values(),
    ];
    const consentFlag = await allStudentsConsented(prisma, identity.schoolId, students);
    const classPublish = input.scope === 'CLASS';
    const directPublish = classPublish || identity.kind === 'PRINCIPAL';
    if (input.scope === 'SCHOOL' && directPublish && !consentFlag) {
      throw new CustomError('Publication consent is required for all featured students', 409);
    }
    const resolvedMedia = await resolveOwnedMedia(prisma, identity, input.media);
    const reviewWindowHours = await configNumber(
      prisma,
      identity.schoolId,
      'moderation.wall.windowHours',
    );
    const now = new Date();
    try {
      return await prisma.$transaction(async (tx) => {
        const post = await tx.wallPost.create({
          data: {
            schoolId: identity.schoolId,
            scope: input.scope,
            classSectionId: input.scope === 'CLASS' ? input.classSectionId : null,
            contentType: input.contentType,
            authorUserId: identity.userId,
            idempotencyKey,
            requestHash: expectedHash,
            sourceType: resolved.sourceType,
            sourceId: resolved.sourceId,
            title: input.title,
            body: input.body ?? null,
            media: resolvedMedia,
            status: directPublish ? 'PUBLISHED' : 'PENDING_REVIEW',
            public: input.scope === 'SCHOOL' && directPublish,
            consentFlag: input.scope === 'SCHOOL' ? consentFlag : false,
            reviewDeadlineAt: directPublish
              ? null
              : new Date(now.getTime() + reviewWindowHours * HOUR_MS),
            pinExpiry: input.pinExpiry ?? null,
            publishedAt: directPublish ? now : null,
            ...(students.length > 0
              ? { students: { create: students.map((student) => ({ studentId: student.id })) } }
              : {}),
          },
          select: postSelect,
        });
        if (classPublish) {
          await notifyPublishedWallAudience(tx, {
            schoolId: identity.schoolId,
            postId: post.id,
            title: post.title,
            scope: 'CLASS',
            classSectionId: post.classSection.id,
          });
          await notifySchoolPromotionReviewers(
            tx,
            identity,
            post.id,
            post.classSection?.displayName ?? 'a class',
          );
        } else if (!directPublish) {
          await notifyReviewers(tx, identity, post.id);
        } else {
          await notifyPublishedWallAudience(tx, {
            schoolId: identity.schoolId,
            postId: post.id,
            title: post.title,
            scope: 'SCHOOL',
          });
        }
        await auditWall(tx, {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'CREATE',
          entityType: 'WallPost',
          entityId: post.id,
          after: {
            id: post.id,
            contentType: post.contentType,
            status: post.status,
            sourceType: post.sourceType,
            sourceId: post.sourceId,
            studentCount: students.length,
            consentFlag,
            hasMedia: resolvedMedia.length > 0,
            scope: input.scope,
            classSectionId: input.classSectionId ?? null,
          },
          source: classPublish
            ? 'teacher-class-wall-publication'
            : directPublish
              ? 'principal-wall-publication'
              : 'wall-submission',
        });
        return { post: toInternalPost(post), idempotentReplay: false };
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        const concurrent = await prisma.wallPost.findFirst({
          where: { authorUserId: identity.userId, idempotencyKey },
          select: { ...postSelect, requestHash: true },
        });
        if (concurrent?.requestHash === expectedHash) {
          const { requestHash: _hash, ...post } = concurrent;
          return { post: toInternalPost(post), idempotentReplay: true };
        }
        throw new CustomError('A conflicting School Wall post already exists', 409);
      }
      throw error;
    }
  }

  static async listClassFeed(query, actor) {
    const identity = assertTenantIdentity(actor);
    await assertWallEnabled(prisma, identity.schoolId, 'CLASS');
    let classIds = [];
    if (identity.kind === 'STUDENT') {
      const student = await prisma.studentProfile.findFirst({
        where: {
          userId: identity.userId,
          schoolId: identity.schoolId,
          user: { status: 'ACTIVE', kind: 'STUDENT' },
        },
        select: {
          enrollments: {
            where: { isCurrent: true },
            take: 1,
            select: { classSectionId: true },
          },
        },
      });
      const classSectionId = student?.enrollments[0]?.classSectionId;
      if (!classSectionId) throw new CustomError('A current class enrollment is required', 403);
      classIds = [classSectionId];
    } else if (identity.kind === 'TEACHER') {
      classIds = [...(await teacherAccess(prisma, identity)).allClassIds];
    } else if (['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)) {
      if (!query.classSectionId) {
        throw new CustomError('Select a class to view its Class Wall', 400);
      }
      const classSection = await prisma.classSection.findFirst({
        where: {
          id: query.classSectionId,
          schoolId: identity.schoolId,
          isActive: true,
        },
        select: { id: true },
      });
      if (!classSection) throw new CustomError('Class Wall not found', 404);
      classIds = [classSection.id];
    } else {
      throw new CustomError('Class Wall access is required', 403);
    }
    if (query.classSectionId && !classIds.includes(query.classSectionId)) {
      throw new CustomError('Class Wall not found', 404);
    }
    const where = {
      schoolId: identity.schoolId,
      scope: 'CLASS',
      classSectionId: {
        in: query.classSectionId ? [query.classSectionId] : classIds,
      },
      status: 'PUBLISHED',
      archivedAt: null,
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.wallPost.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        select: postSelect,
      }),
      prisma.wallPost.count({ where }),
    ]);
    return {
      items: items.map(toInternalPost),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async listPosts(query, actor) {
    const identity = assertTenantIdentity(actor);
    const allowedScopes = await enabledWallScopes(prisma, identity.schoolId);
    if (allowedScopes.length === 0)
      throw new CustomError('Walls are not enabled for this school', 404);
    if (query.scope !== 'ALL' && !allowedScopes.includes(query.scope)) {
      throw new CustomError(
        `${query.scope === 'CLASS' ? 'Class' : 'School'} Wall is not enabled for this school`,
        404,
      );
    }
    const isAdmin = ['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind);
    if (
      (!identity.permissions.includes('wall:submit') &&
        !identity.permissions.includes('wall:manage')) ||
      (!isAdmin && identity.kind !== 'TEACHER')
    ) {
      throw new CustomError('School Wall staff access is required', 403);
    }
    let teacherClasses = null;
    if (!isAdmin) {
      const access = await teacherAccess(prisma, identity);
      teacherClasses = [...access.allClassIds];
      if (query.classSectionId && !access.allClassIds.has(query.classSectionId)) {
        throw new CustomError('Associated Class Wall not found', 404);
      }
    } else if (query.classSectionId) {
      const exists = await prisma.classSection.findFirst({
        where: { id: query.classSectionId, schoolId: identity.schoolId },
        select: { id: true },
      });
      if (!exists) throw new CustomError('Class Wall not found', 404);
    }
    const where = {
      schoolId: identity.schoolId,
      ...(query.scope === 'ALL' ? { scope: { in: allowedScopes } } : { scope: query.scope }),
      ...(query.classSectionId ? { classSectionId: query.classSectionId } : {}),
      ...(!isAdmin
        ? {
            OR: [
              { scope: 'CLASS', classSectionId: { in: teacherClasses } },
              { scope: 'SCHOOL', authorUserId: identity.userId },
            ],
          }
        : {}),
      ...(query.status === 'ALL' ? {} : { status: query.status }),
      ...(query.contentType ? { contentType: query.contentType } : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.wallPost.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: postSelect,
      }),
      prisma.wallPost.count({ where }),
    ]);
    return {
      visibility: isAdmin ? 'SCHOOL_AND_CLASS_OVERSIGHT' : 'ASSOCIATED_CLASS_WALLS',
      items: items.map(toInternalPost),
      pagination: pagination({ page: query.page, limit: query.limit, total, count: items.length }),
    };
  }

  static async promoteClassPost(postId, actor) {
    const identity = assertTenantIdentity(actor);
    if (
      !['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind) ||
      !identity.permissions.includes('wall:manage')
    ) {
      throw new CustomError('School Wall promotion access is required', 403);
    }
    await Promise.all([
      assertWallEnabled(prisma, identity.schoolId, 'CLASS'),
      assertWallEnabled(prisma, identity.schoolId, 'SCHOOL'),
    ]);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`class-wall-promotion:${postId}`}, 0))`;
      const existingPromotion = await tx.wallPost.findFirst({
        where: {
          schoolId: identity.schoolId,
          scope: 'SCHOOL',
          sourceType: 'CLASS_WALL_POST',
          sourceId: postId,
        },
        select: postSelect,
      });
      if (existingPromotion) {
        return { post: toInternalPost(existingPromotion), idempotentReplay: true };
      }
      const classPost = await tx.wallPost.findFirst({
        where: {
          id: postId,
          schoolId: identity.schoolId,
          scope: 'CLASS',
          status: 'PUBLISHED',
        },
        select: postSelect,
      });
      if (!classPost) throw new CustomError('Published Class Wall post not found', 404);
      const students = classPost.students.map(({ student }) => student);
      const consentFlag = await allStudentsConsented(tx, identity.schoolId, students);
      if (!consentFlag) {
        throw new CustomError('Publication consent is required for all featured students', 409);
      }
      const now = new Date();
      const promoted = await tx.wallPost.create({
        data: {
          schoolId: identity.schoolId,
          scope: 'SCHOOL',
          classSectionId: null,
          contentType: classPost.contentType,
          authorUserId: classPost.authorUserId,
          sourceType: 'CLASS_WALL_POST',
          sourceId: classPost.id,
          title: classPost.title,
          body: classPost.body,
          media: classPost.media ?? [],
          status: 'PUBLISHED',
          public: true,
          consentFlag,
          publishedAt: now,
          ...(students.length
            ? {
                students: {
                  create: students.map((student) => ({ studentId: student.id })),
                },
              }
            : {}),
        },
        select: postSelect,
      });
      await tx.wallPostReview.create({
        data: {
          postId: promoted.id,
          reviewerUserId: identity.userId,
          action: 'PROMOTE_CLASS_TO_SCHOOL',
        },
      });
      if (classPost.authorUserId) {
        await tx.notification.create({
          data: {
            schoolId: identity.schoolId,
            category: 'SCHOOL_NOTICE',
            title: 'Class Wall post promoted',
            body: 'Your Class Wall post is now also published on the School Wall.',
            sourceType: 'CLASS_WALL_PROMOTED',
            sourceId: promoted.id,
            recipients: { create: { userId: classPost.authorUserId } },
          },
        });
      }
      await notifyPublishedWallAudience(tx, {
        schoolId: identity.schoolId,
        postId: promoted.id,
        title: promoted.title,
        scope: 'SCHOOL',
      });
      await auditWall(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'APPROVE',
        entityType: 'WallPost',
        entityId: promoted.id,
        after: {
          id: promoted.id,
          sourceClassPostId: classPost.id,
          classSectionId: classPost.classSection?.id ?? null,
          status: promoted.status,
        },
        source: 'class-to-school-wall-promotion',
      });
      return { post: toInternalPost(promoted), idempotentReplay: false };
    });
  }

  static async updateRequestedPost(postId, input, actor) {
    const identity = assertTenantIdentity(actor);
    if (
      !identity.permissions.includes('wall:submit') &&
      !identity.permissions.includes('wall:manage')
    ) {
      throw new CustomError('School Wall submission permission is required', 403);
    }
    await assertWallEnabled(prisma, identity.schoolId);
    const reviewWindowHours = await configNumber(
      prisma,
      identity.schoolId,
      'moderation.wall.windowHours',
    );
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`wall-post:${postId}`}, 0))`;
      const existing = await tx.wallPost.findFirst({
        where: { id: postId, schoolId: identity.schoolId, authorUserId: identity.userId },
        select: postSelect,
      });
      if (!existing) throw new CustomError('School Wall post not found', 404);
      if (existing.status !== 'REQUESTED_CHANGES') {
        throw new CustomError('Only a requested-changes post may be revised', 409);
      }
      if (input.media && existing.contentType === 'PHOTO_GALLERY' && input.media.length === 0) {
        throw new CustomError('Photo Gallery posts require at least one image', 400);
      }
      const resolvedMedia = input.media
        ? await resolveOwnedMedia(tx, identity, input.media)
        : undefined;
      const updated = await tx.wallPost.update({
        where: { id: existing.id },
        data: {
          ...input,
          ...(resolvedMedia ? { media: resolvedMedia } : {}),
          status: 'PENDING_REVIEW',
          reviewDeadlineAt: new Date(Date.now() + reviewWindowHours * HOUR_MS),
        },
        select: postSelect,
      });
      await notifyReviewers(tx, identity, updated.id);
      await auditWall(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'UPDATE',
        entityType: 'WallPost',
        entityId: updated.id,
        after: {
          id: updated.id,
          status: updated.status,
          changedFields: Object.keys(input),
          hasMedia: Array.isArray(updated.media) && updated.media.length > 0,
        },
        source: 'wall-requested-changes-resubmission',
      });
      return toInternalPost(updated);
    });
  }

  static async reviewPost(postId, input, actor) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('wall:manage')) {
      throw new CustomError('School Wall management permission is required', 403);
    }
    if (!['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)) {
      throw new CustomError('School administrator access is required', 403);
    }
    await assertWallEnabled(prisma, identity.schoolId);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`wall-post:${postId}`}, 0))`;
      const existing = await tx.wallPost.findFirst({
        where: { id: postId, schoolId: identity.schoolId },
        select: postSelect,
      });
      if (!existing) throw new CustomError('School Wall post not found', 404);
      if (existing.authorUserId === identity.userId) {
        throw new CustomError('A Wall post cannot be self-approved', 403);
      }
      const targetStatus =
        input.action === 'APPROVE'
          ? 'PUBLISHED'
          : input.action === 'REQUEST_CHANGES'
            ? 'REQUESTED_CHANGES'
            : 'DECLINED';
      if (existing.status === targetStatus) {
        return { post: toInternalPost(existing), idempotentReplay: true };
      }
      if (existing.status !== 'PENDING_REVIEW') {
        throw new CustomError('School Wall post was already reviewed', 409);
      }
      const now = new Date();
      let consentFlag = existing.consentFlag;
      if (input.action === 'APPROVE') {
        const students = existing.students.map(({ student }) => student);
        consentFlag = await allStudentsConsented(tx, identity.schoolId, students, now);
        if (!consentFlag) {
          throw new CustomError('Publication consent is required for all featured students', 409);
        }
      }
      await tx.wallPost.update({
        where: { id: existing.id },
        data: {
          status: targetStatus,
          public: input.action === 'APPROVE',
          consentFlag,
          reviewDeadlineAt: null,
          publishedAt: input.action === 'APPROVE' ? now : null,
        },
      });
      await tx.honourBoardEntry.updateMany({
        where: { wallPostId: existing.id },
        data: {
          featured: input.action === 'APPROVE',
          featuredAt: input.action === 'APPROVE' ? now : null,
        },
      });
      await tx.wallPostReview.create({
        data: {
          postId: existing.id,
          reviewerUserId: identity.userId,
          action: input.action,
          note: input.note ?? null,
        },
      });
      if (existing.author) {
        const author = await tx.user.findFirst({
          where: { id: existing.authorUserId, schoolId: identity.schoolId, status: 'ACTIVE' },
          select: { id: true },
        });
        if (author) {
          await tx.notification.create({
            data: {
              schoolId: identity.schoolId,
              category: 'SCHOOL_NOTICE',
              title:
                input.action === 'APPROVE'
                  ? 'School Wall post published'
                  : input.action === 'REQUEST_CHANGES'
                    ? 'School Wall changes requested'
                    : 'School Wall post update',
              body:
                input.action === 'APPROVE'
                  ? 'Your reviewed post is now published on the School Wall.'
                  : input.action === 'REQUEST_CHANGES'
                    ? 'Open your School Wall workspace to review the requested changes.'
                    : 'Your School Wall submission was not published.',
              sourceType: 'WALL_REVIEW',
              sourceId: existing.id,
              recipients: { create: { userId: author.id } },
            },
          });
        }
      }
      if (input.action === 'APPROVE') {
        await notifyPublishedWallAudience(tx, {
          schoolId: identity.schoolId,
          postId: existing.id,
          title: existing.title,
          scope: 'SCHOOL',
        });
      }
      await auditWall(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action:
          input.action === 'APPROVE'
            ? 'APPROVE'
            : input.action === 'DECLINE'
              ? 'DECLINE'
              : 'UPDATE',
        entityType: 'WallPost',
        entityId: existing.id,
        after: {
          id: existing.id,
          status: targetStatus,
          consentFlag,
          reviewAction: input.action,
          hasReviewNote: Boolean(input.note),
        },
        source: 'school-wall-review',
      });
      const reviewed = await tx.wallPost.findUniqueOrThrow({
        where: { id: existing.id },
        select: postSelect,
      });
      return { post: toInternalPost(reviewed), idempotentReplay: false };
    });
  }

  static async createConsent(input, actor) {
    const identity = assertTenantIdentity(actor);
    if (
      !identity.permissions.includes('wall:manage') ||
      !['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)
    ) {
      throw new CustomError('School Wall consent management is required', 403);
    }
    await assertWallEnabled(prisma, identity.schoolId);
    const now = new Date();
    if (input.grantedAt > now)
      throw new CustomError('Consent grant time cannot be in the future', 400);
    if (input.expiresAt && input.expiresAt <= input.grantedAt) {
      throw new CustomError('Consent expiry must be after the grant time', 400);
    }
    if (input.expiresAt && input.expiresAt <= now) {
      throw new CustomError('Consent expiry must be in the future', 400);
    }
    const student = await prisma.studentProfile.findFirst({
      where: {
        schoolId: identity.schoolId,
        userId: input.studentUserId,
        user: { status: 'ACTIVE', kind: 'STUDENT' },
      },
      select: { id: true },
    });
    if (!student) throw new CustomError('Student not found', 404);
    return prisma.$transaction(async (tx) => {
      await resolveOwnedMediaAsset(tx, {
        schoolId: identity.schoolId,
        userId: identity.userId,
        assetId: input.evidenceAssetId,
      });
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`wall-consent:${student.id}`}, 0))`;
      await tx.studentPublicationConsent.updateMany({
        where: { studentId: student.id, purpose: CONSENT_PURPOSE, isCurrent: true },
        data: { isCurrent: false, revokedAt: now },
      });
      const consent = await tx.studentPublicationConsent.create({
        data: {
          schoolId: identity.schoolId,
          studentId: student.id,
          purpose: CONSENT_PURPOSE,
          guardianName: input.guardianName,
          evidenceAssetId: input.evidenceAssetId ?? null,
          recordedByUserId: identity.userId,
          grantedAt: input.grantedAt,
          expiresAt: input.expiresAt ?? null,
        },
        select: consentSelect,
      });
      await auditWall(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'CREATE',
        entityType: 'StudentPublicationConsent',
        entityId: consent.id,
        after: {
          id: consent.id,
          studentUserId: input.studentUserId,
          purpose: CONSENT_PURPOSE,
          grantedAt: input.grantedAt,
          expiresAt: input.expiresAt ?? null,
          hasEvidence: Boolean(input.evidenceAssetId),
        },
        source: 'school-wall-consent',
      });
      return toConsent(consent);
    });
  }

  static async listConsents(query, actor) {
    const identity = assertTenantIdentity(actor);
    if (
      !identity.permissions.includes('wall:manage') ||
      !['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)
    ) {
      throw new CustomError('School Wall consent management is required', 403);
    }
    await assertWallEnabled(prisma, identity.schoolId);
    const where = {
      schoolId: identity.schoolId,
      purpose: CONSENT_PURPOSE,
      ...(query.currentOnly ? { isCurrent: true } : {}),
      ...(query.studentUserId ? { student: { userId: query.studentUserId } } : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.studentPublicationConsent.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: consentSelect,
      }),
      prisma.studentPublicationConsent.count({ where }),
    ]);
    return {
      items: items.map(toConsent),
      pagination: pagination({ page: query.page, limit: query.limit, total, count: items.length }),
    };
  }

  static async revokeConsent(consentId, actor) {
    const identity = assertTenantIdentity(actor);
    if (
      !identity.permissions.includes('wall:manage') ||
      !['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)
    ) {
      throw new CustomError('School Wall consent management is required', 403);
    }
    await assertWallEnabled(prisma, identity.schoolId);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`wall-consent-id:${consentId}`}, 0))`;
      const existing = await tx.studentPublicationConsent.findFirst({
        where: { id: consentId, schoolId: identity.schoolId, purpose: CONSENT_PURPOSE },
        select: consentSelect,
      });
      if (!existing) throw new CustomError('Publication consent not found', 404);
      if (!existing.isCurrent)
        return {
          consent: toConsent(existing),
          archivedPostCount: 0,
          idempotentReplay: true,
        };
      const revokedAt = new Date();
      const consent = await tx.studentPublicationConsent.update({
        where: { id: existing.id },
        data: { isCurrent: false, revokedAt },
        select: consentSelect,
      });
      const linked = await tx.wallPostStudent.findMany({
        where: { studentId: existing.student.id, post: { status: 'PUBLISHED', public: true } },
        select: { postId: true },
      });
      const postIds = linked.map(({ postId }) => postId);
      const archived =
        postIds.length === 0
          ? { count: 0 }
          : await tx.wallPost.updateMany({
              where: { id: { in: postIds }, schoolId: identity.schoolId, status: 'PUBLISHED' },
              data: {
                status: 'ARCHIVED',
                public: false,
                consentFlag: false,
                publishedAt: null,
                archivedAt: revokedAt,
              },
            });
      if (postIds.length > 0) {
        await tx.honourBoardEntry.updateMany({
          where: { wallPostId: { in: postIds } },
          data: { featured: false, featuredAt: null },
        });
      }
      await auditWall(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'UPDATE',
        entityType: 'StudentPublicationConsent',
        entityId: existing.id,
        after: {
          id: existing.id,
          revoked: true,
          revokedAt,
          archivedPostCount: archived.count,
        },
        source: 'school-wall-consent-revocation',
      });
      return {
        consent: toConsent(consent),
        archivedPostCount: archived.count,
        idempotentReplay: false,
      };
    });
  }

  static async readPublic(schoolSlug, query) {
    const now = new Date();
    const school = await prisma.school.findFirst({
      where: {
        slug: schoolSlug,
        status: { in: ['ACTIVE', 'TRIAL'] },
        publicWallEnabled: true,
        featureFlags: { some: { key: 'schoolWall.enabled', enabled: true } },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        primaryColor: true,
        secondaryColor: true,
      },
    });
    if (!school) throw new CustomError('School Wall is unavailable', 404);
    const consentWhere = {
      purpose: CONSENT_PURPOSE,
      isCurrent: true,
      grantedAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    };
    const where = {
      schoolId: school.id,
      scope: 'SCHOOL',
      status: 'PUBLISHED',
      public: true,
      consentFlag: true,
      OR: [{ pinExpiry: null }, { pinExpiry: { gt: now } }],
      students: {
        every: {
          student: { publicationConsents: { some: consentWhere } },
        },
      },
      ...(query.contentType ? { contentType: query.contentType } : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.wallPost.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        select: publicPostSelect,
      }),
      prisma.wallPost.count({ where }),
    ]);
    return {
      school: {
        name: school.name,
        slug: school.slug,
        logoUrl: school.logoUrl,
        primaryColor: school.primaryColor,
        secondaryColor: school.secondaryColor,
      },
      items: items.map(toPublicPost),
      pagination: pagination({ page: query.page, limit: query.limit, total, count: items.length }),
    };
  }

  static async publishDueSparkSelections({ schoolId = null, now = new Date() } = {}) {
    const selections = await prisma.sparkWallSelection.findMany({
      where: {
        namesRevealed: true,
        lockedAt: { not: null },
        classSection: {
          ...(schoolId ? { schoolId } : {}),
          school: {
            status: { in: ['ACTIVE', 'TRIAL'] },
            publicWallEnabled: true,
            featureFlags: { some: { key: 'schoolWall.enabled', enabled: true } },
          },
        },
      },
      select: {
        id: true,
        weekStart: true,
        responseIds: true,
        selectedByUserId: true,
        classSection: {
          select: {
            id: true,
            schoolId: true,
            displayName: true,
            school: { select: { timezone: true } },
          },
        },
      },
      orderBy: [{ weekStart: 'asc' }, { id: 'asc' }],
      take: 500,
    });
    let dueCount = 0;
    let publishedCount = 0;
    let missingConsentCount = 0;
    let existingPostCount = 0;
    let incompleteSelectionCount = 0;
    for (const selection of selections) {
      const localDate = formatInTimeZone(
        now,
        selection.classSection.school.timezone || 'Asia/Kolkata',
        'yyyy-MM-dd',
      );
      if (localDate < fridayFor(selection.weekStart)) continue;
      dueCount += 1;
      try {
        const outcome = await prisma.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`wall-spark-publication:${selection.id}`}, 0))`;
          const existing = await tx.wallPost.findFirst({
            where: {
              schoolId: selection.classSection.schoolId,
              sourceType: 'SPARK_SELECTION',
              sourceId: selection.id,
            },
            select: { id: true },
          });
          if (existing) return 'EXISTS';
          const responses = await tx.sparkResponse.findMany({
            where: {
              id: { in: selection.responseIds },
              classSectionId: selection.classSection.id,
              status: 'SELECTED_FOR_WALL',
              selectedForWall: true,
            },
            select: {
              id: true,
              responseText: true,
              student: { select: { id: true, userId: true } },
            },
            orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
          });
          if (responses.length === 0 || responses.length !== selection.responseIds.length) {
            return 'INCOMPLETE';
          }
          const students = [
            ...new Map(responses.map(({ student }) => [student.id, student])).values(),
          ];
          if (!(await allStudentsConsented(tx, selection.classSection.schoolId, students, now))) {
            return 'MISSING_CONSENT';
          }
          const title = `Spark Picks · Week of ${isoDate(selection.weekStart)}`;
          const body = sparkPickBody(responses);
          const post = await tx.wallPost.create({
            data: {
              schoolId: selection.classSection.schoolId,
              scope: 'SCHOOL',
              contentType: 'SPARK_PICK',
              authorUserId: selection.selectedByUserId,
              idempotencyKey: `spark-friday:${selection.id}`,
              requestHash: hashRequest({
                selectionId: selection.id,
                responseIds: selection.responseIds,
              }),
              sourceType: 'SPARK_SELECTION',
              sourceId: selection.id,
              title,
              body,
              media: [],
              status: 'PUBLISHED',
              public: true,
              consentFlag: true,
              publishedAt: now,
              students: { create: students.map((student) => ({ studentId: student.id })) },
            },
            select: { id: true },
          });
          await tx.notification.create({
            data: {
              schoolId: selection.classSection.schoolId,
              category: 'SPARK_ECHO',
              title: 'Spark response featured',
              body: 'One of your selected Spark responses is now featured on the School Wall.',
              sourceType: STUDENT_NOTIFICATION_EVENTS.SPARK_WALL_FEATURED,
              sourceId: post.id,
              recipients: { create: students.map((student) => ({ studentId: student.id })) },
            },
          });
          await notifyPublishedWallAudience(tx, {
            schoolId: selection.classSection.schoolId,
            postId: post.id,
            title,
            scope: 'SCHOOL',
          });
          await auditWall(tx, {
            schoolId: selection.classSection.schoolId,
            actorUserId: null,
            action: 'CREATE',
            entityType: 'WallPost',
            entityId: post.id,
            after: {
              id: post.id,
              contentType: 'SPARK_PICK',
              sourceType: 'SPARK_SELECTION',
              selectionId: selection.id,
              responseCount: responses.length,
              studentCount: students.length,
              consentFlag: true,
            },
            source: 'spark-friday-auto-publication',
          });
          return 'PUBLISHED';
        });
        if (outcome === 'PUBLISHED') publishedCount += 1;
        else if (outcome === 'MISSING_CONSENT') missingConsentCount += 1;
        else if (outcome === 'EXISTS') existingPostCount += 1;
        else if (outcome === 'INCOMPLETE') incompleteSelectionCount += 1;
      } catch (error) {
        if (error?.code === 'P2002') existingPostCount += 1;
        else throw error;
      }
    }
    return {
      examinedSparkSelectionCount: selections.length,
      dueSparkSelectionCount: dueCount,
      publishedSparkSelectionCount: publishedCount,
      missingSparkConsentCount: missingConsentCount,
      existingSparkPostCount: existingPostCount,
      incompleteSparkSelectionCount: incompleteSelectionCount,
    };
  }

  static async processOverdue({ schoolId = null, now = new Date() } = {}) {
    const sparkPublications = await WallService.publishDueSparkSelections({ schoolId, now });
    const pending = await prisma.wallPost.findMany({
      where: {
        ...(schoolId ? { schoolId } : {}),
        status: 'PENDING_REVIEW',
        reviewDeadlineAt: { lte: now },
      },
      select: { id: true, schoolId: true, authorUserId: true },
      take: 500,
    });
    let archivedReviewCount = 0;
    for (const post of pending) {
      try {
        await prisma.$transaction(async (tx) => {
          const result = await tx.wallPost.updateMany({
            where: { id: post.id, status: 'PENDING_REVIEW' },
            data: {
              status: 'ARCHIVED',
              public: false,
              publishedAt: null,
              archivedAt: now,
              reviewDeadlineAt: null,
            },
          });
          if (result.count === 0) return;
          if (post.authorUserId) {
            await tx.notification.create({
              data: {
                schoolId: post.schoolId,
                category: 'SCHOOL_NOTICE',
                title: 'School Wall review window closed',
                body: 'A School Wall submission was archived after the review window elapsed.',
                sourceType: 'WALL_REVIEW_TIMEOUT',
                sourceId: post.id,
                recipients: { create: { userId: post.authorUserId } },
              },
            });
          }
          await auditWall(tx, {
            schoolId: post.schoolId,
            actorUserId: null,
            action: 'UPDATE',
            entityType: 'WallPost',
            entityId: post.id,
            after: { id: post.id, status: 'ARCHIVED', reason: 'REVIEW_TIMEOUT' },
            source: 'school-wall-timeout',
          });
          archivedReviewCount += 1;
        });
      } catch (error) {
        if (error?.code !== 'P2002') throw error;
      }
    }

    const expiredPublished = await prisma.wallPost.findMany({
      where: {
        ...(schoolId ? { schoolId } : {}),
        status: 'PUBLISHED',
        public: true,
        OR: [
          { pinExpiry: { lte: now } },
          {
            students: {
              some: {
                student: {
                  publicationConsents: {
                    none: {
                      purpose: CONSENT_PURPOSE,
                      isCurrent: true,
                      grantedAt: { lte: now },
                      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
                    },
                  },
                },
              },
            },
          },
        ],
      },
      select: { id: true, schoolId: true },
      take: 500,
    });
    let archivedPublishedCount = 0;
    for (const post of expiredPublished) {
      const result = await prisma.wallPost.updateMany({
        where: { id: post.id, status: 'PUBLISHED' },
        data: {
          status: 'ARCHIVED',
          public: false,
          consentFlag: false,
          publishedAt: null,
          archivedAt: now,
        },
      });
      archivedPublishedCount += result.count;
      if (result.count > 0) {
        await prisma.honourBoardEntry.updateMany({
          where: { wallPostId: post.id },
          data: { featured: false, featuredAt: null },
        });
      }
    }
    return {
      ...sparkPublications,
      examinedReviewCount: pending.length,
      archivedReviewCount,
      examinedPublishedCount: expiredPublished.length,
      archivedPublishedCount,
    };
  }
}
