import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { claimDropRateLimit } from '@/services/v1/dropRateLimit.service.js';

const DROP_FEATURE_KEY = 'drop.enabled';
const WINDOW_KEY = 'drop.rateLimit.windowHours';
const MAX_KEY = 'drop.rateLimit.maxSubmissions';

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const findPublicSchool = (schoolSlug) =>
  prisma.school.findUnique({
    where: { slug: schoolSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      featureFlags: {
        where: { key: DROP_FEATURE_KEY },
        select: { enabled: true },
      },
      configs: {
        where: { key: { in: [WINDOW_KEY, MAX_KEY] }, scope: 'SCHOOL' },
        select: { key: true, value: true },
      },
    },
  });

const findSchoolForStudent = (schoolId, userId) =>
  prisma.school.findFirst({
    where: {
      id: schoolId,
      users: {
        some: {
          id: userId,
          kind: 'STUDENT',
          status: 'ACTIVE',
          studentProfile: { isNot: null },
        },
      },
    },
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      featureFlags: {
        where: { key: DROP_FEATURE_KEY },
        select: { enabled: true },
      },
      configs: {
        where: { key: { in: [WINDOW_KEY, MAX_KEY] }, scope: 'SCHOOL' },
        select: { key: true, value: true },
      },
      users: {
        where: { id: userId },
        take: 1,
        select: { studentProfile: { select: { id: true } } },
      },
    },
  });

const assertDropAvailable = (school) => {
  if (!school || !['ACTIVE', 'TRIAL'].includes(school.status)) {
    throw new CustomError('School not found', 404);
  }
  if (!school.featureFlags[0]?.enabled) {
    throw new CustomError('The Drop is not available for this school', 404);
  }
  return school;
};

const getDropLimits = (school) => {
  const values = new Map(school.configs.map((row) => [row.key, Number(row.value)]));
  return {
    windowSeconds: Math.max(1, values.get(WINDOW_KEY) || 6) * 60 * 60,
    maxSubmissions: Math.max(1, values.get(MAX_KEY) || 1),
  };
};

const publicReceiptSelect = {
  id: true,
  status: true,
  addressedPublicNote: true,
  createdAt: true,
  addressedAt: true,
  category: { select: { slug: true, label: true } },
};

const normalizeComparableText = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

const assertPublicNoteDoesNotRepeatSubmission = (submissionText, publicNote) => {
  if (!publicNote) return;
  const source = normalizeComparableText(submissionText);
  const note = normalizeComparableText(publicNote);
  if (source && (note === source || note.includes(source))) {
    throw new CustomError(
      'The public accountability note must not reproduce the anonymous text',
      400,
    );
  }
};

const assertTenantActor = (actor) => {
  const actorUserId = actor?.id ?? actor?.userId;
  if (!actorUserId || !actor.schoolId || actor.kind === 'SYSTEM_ADMIN') {
    throw new CustomError('A school tenant context is required', 403);
  }
  return { actorUserId, schoolId: actor.schoolId };
};

export class DropService {
  static async listCategories(schoolSlug) {
    const school = assertDropAvailable(await findPublicSchool(schoolSlug));
    const categories = await prisma.dropCategory.findMany({
      where: { schoolId: school.id, isActive: true },
      orderBy: [{ label: 'asc' }],
      select: { slug: true, label: true },
    });
    return { school: { name: school.name, slug: school.slug }, categories };
  }

  static async submit(
    schoolSlug,
    { categorySlug, text },
    deviceToken,
    rateLimit = claimDropRateLimit,
  ) {
    if (
      typeof deviceToken !== 'string' ||
      deviceToken.length < 24 ||
      deviceToken.length > 160 ||
      !/^[A-Za-z0-9._~-]+$/.test(deviceToken)
    ) {
      throw new CustomError('A valid X-Drop-Device-Token header is required', 400);
    }
    if (typeof rateLimit !== 'function') {
      throw new CustomError('The Drop rate limiter is unavailable', 503);
    }

    const school = assertDropAvailable(await findPublicSchool(schoolSlug));
    const category = await prisma.dropCategory.findFirst({
      where: { schoolId: school.id, slug: categorySlug, isActive: true },
      select: { id: true, slug: true, label: true, routesTo: true },
    });
    if (!category) throw new CustomError('Drop category not found', 404);

    const claim = await rateLimit({
      schoolId: school.id,
      deviceToken,
      ...getDropLimits(school),
    });
    try {
      const created = await prisma.dropSubmission.create({
        data: {
          schoolId: school.id,
          categoryId: category.id,
          text,
          routedTo: category.routesTo,
        },
        select: { id: true, status: true, createdAt: true },
      });
      return {
        ...created,
        category: { slug: category.slug, label: category.label },
        receiptPath: `/drop/${school.slug}/receipts/${created.id}`,
      };
    } catch (error) {
      try {
        await claim?.release?.();
      } catch {
        // Preserve the database error; the ephemeral counter expires automatically.
      }
      throw error;
    }
  }

  static async submitForStudent({ categorySlug, text }, actor, rateLimit = claimDropRateLimit) {
    const userId = actor?.id ?? actor?.userId;
    if (!userId || !actor?.schoolId || actor?.kind !== 'STUDENT') {
      throw new CustomError('Student Drop access is required', 403);
    }
    if (typeof rateLimit !== 'function') {
      throw new CustomError('The Drop rate limiter is unavailable', 503);
    }

    const school = assertDropAvailable(await findSchoolForStudent(actor.schoolId, userId));
    const studentId = school.users[0]?.studentProfile?.id;
    if (!studentId) throw new CustomError('An active student profile is required', 403);

    const category = await prisma.dropCategory.findFirst({
      where: { schoolId: school.id, slug: categorySlug, isActive: true },
      select: { id: true, slug: true, label: true, routesTo: true },
    });
    if (!category) throw new CustomError('Drop category not found', 404);

    // The student identity is used only to claim an ephemeral rate-limit bucket.
    // It is deliberately never written to the anonymous Drop submission.
    const claim = await rateLimit({
      schoolId: school.id,
      deviceToken: `student:${studentId}`,
      ...getDropLimits(school),
    });
    try {
      const created = await prisma.dropSubmission.create({
        data: {
          schoolId: school.id,
          categoryId: category.id,
          text,
          routedTo: category.routesTo,
        },
        select: { id: true, status: true, createdAt: true },
      });
      return {
        ...created,
        category: { slug: category.slug, label: category.label },
        receiptPath: `/drop/${school.slug}/receipts/${created.id}`,
      };
    } catch (error) {
      try {
        await claim?.release?.();
      } catch {
        // Preserve the database error; the ephemeral counter expires automatically.
      }
      throw error;
    }
  }

  static async getReceipt(schoolSlug, submissionId) {
    const school = assertDropAvailable(await findPublicSchool(schoolSlug));
    const receipt = await prisma.dropSubmission.findFirst({
      where: { id: submissionId, schoolId: school.id },
      select: publicReceiptSelect,
    });
    if (!receipt) throw new CustomError('Drop receipt not found', 404);
    return receipt;
  }

  static async listAddressedReceipts(schoolSlug, { page, limit }) {
    const school = assertDropAvailable(await findPublicSchool(schoolSlug));
    const where = {
      schoolId: school.id,
      status: 'ADDRESSED',
      addressedPublicNote: { not: null },
    };
    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.dropSubmission.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ addressedAt: 'desc' }, { id: 'desc' }],
        select: publicReceiptSelect,
      }),
      prisma.dropSubmission.count({ where }),
    ]);
    return { items, pagination: pagination({ page, limit, total, count: items.length }) };
  }

  static async listForSchool({ page, limit, status, categorySlug }, actor) {
    const { actorUserId, schoolId } = assertTenantActor(actor);
    const where = {
      schoolId,
      ...(status ? { status } : {}),
      ...(categorySlug ? { category: { slug: categorySlug } } : {}),
    };
    const skip = (page - 1) * limit;
    const [items, total] = await prisma.$transaction([
      prisma.dropSubmission.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: { category: { select: { slug: true, label: true } } },
      }),
      prisma.dropSubmission.count({ where }),
    ]);
    await prisma.auditLog.create({
      data: {
        schoolId,
        actorUserId,
        action: 'VIEW',
        entityType: 'DropSubmissionList',
        after: {
          status: status ?? null,
          categorySlug: categorySlug ?? null,
          page,
          limit,
          resultCount: items.length,
        },
        metadata: { source: 'school-drop-read', sourceTextCaptured: false },
      },
    });
    return { items, pagination: pagination({ page, limit, total, count: items.length }) };
  }

  static async getForSchool(submissionId, actor) {
    const { actorUserId, schoolId } = assertTenantActor(actor);
    const submission = await prisma.dropSubmission.findFirst({
      where: { id: submissionId, schoolId },
      include: { category: { select: { slug: true, label: true } } },
    });
    if (!submission) throw new CustomError('Drop submission not found', 404);
    await prisma.auditLog.create({
      data: {
        schoolId,
        actorUserId,
        action: 'VIEW',
        entityType: 'DropSubmission',
        entityId: submission.id,
        metadata: { source: 'school-drop-detail-read', sourceTextCaptured: false },
      },
    });
    return submission;
  }

  static async updateForSchool(submissionId, update, actor) {
    const { actorUserId, schoolId } = assertTenantActor(actor);
    const existing = await prisma.dropSubmission.findFirst({
      where: { id: submissionId, schoolId },
      include: { category: { select: { slug: true, label: true } } },
    });
    if (!existing) throw new CustomError('Drop submission not found', 404);

    const transitions = {
      REVIEWING: ['ADDRESSED', 'ESCALATED', 'ARCHIVED'],
      ESCALATED: ['ADDRESSED', 'ARCHIVED'],
      ADDRESSED: ['ARCHIVED'],
      ARCHIVED: [],
    };
    if (!transitions[existing.status].includes(update.status)) {
      throw new CustomError(
        `Cannot change Drop status from ${existing.status} to ${update.status}`,
        409,
      );
    }
    assertPublicNoteDoesNotRepeatSubmission(existing.text, update.addressedPublicNote);

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.dropSubmission.update({
        where: { id: existing.id },
        data: {
          status: update.status,
          ...(update.internalNotes !== undefined ? { internalNotes: update.internalNotes } : {}),
          ...(update.addressedPublicNote !== undefined
            ? { addressedPublicNote: update.addressedPublicNote }
            : {}),
          ...(update.status === 'ADDRESSED' ? { addressedAt: new Date() } : {}),
        },
        include: { category: { select: { slug: true, label: true } } },
      });
      await tx.auditLog.create({
        data: {
          schoolId,
          actorUserId,
          action: 'UPDATE',
          entityType: 'DropSubmission',
          entityId: existing.id,
          before: { status: existing.status },
          after: {
            status: record.status,
            addressedPublicNote: record.addressedPublicNote,
            addressedAt: record.addressedAt?.toISOString() ?? null,
          },
          metadata: { source: 'school-drop-administration', categorySlug: existing.category.slug },
        },
      });
      return record;
    });
    return updated;
  }
}
