import crypto from 'node:crypto';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import config, { prisma } from '@/config/app.config.js';
import { getConfigDefinition } from '@/config/edusphere/config.registry.js';
import {
  buildNotificationAudience,
  STUDENT_NOTIFICATION_EVENTS,
} from '@/domain/notifications/notificationAudience.js';
import { GeminiAIService } from '@/services/common/GeminiAI.service.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const FALLBACK_AFTER_MS = 48 * 60 * 60 * 1000;
const DEFAULT_TIME_ZONE = 'Asia/Kolkata';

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

const dateValue = (isoDate) => new Date(`${isoDate}T00:00:00.000Z`);
const isoDateValue = (date) => date.toISOString().slice(0, 10);
const addIsoDays = (isoDate, days) =>
  isoDateValue(new Date(dateValue(isoDate).getTime() + days * DAY_MS));
const dayDistance = (left, right) =>
  Math.round(
    (dateValue(isoDateValue(left)).getTime() - dateValue(isoDateValue(right)).getTime()) / DAY_MS,
  );

const promptWindow = (promptDate, timeZone) => ({
  promptDate: dateValue(promptDate),
  launchAt: fromZonedTime(`${promptDate}T08:00:00`, timeZone),
  deadlineAt: fromZonedTime(`${addIsoDays(promptDate, 1)}T00:00:00`, timeZone),
});

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const requestHash = (value) =>
  crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');

const promptSelect = {
  id: true,
  promptText: true,
  promptDate: true,
  launchAt: true,
  deadlineAt: true,
  status: true,
  metadata: true,
  createdAt: true,
  updatedAt: true,
  classSection: {
    select: {
      id: true,
      displayName: true,
      gradeLevel: { select: { gradeNumber: true, name: true } },
      section: { select: { name: true } },
    },
  },
  creator: { select: { id: true, fullName: true, kind: true } },
  _count: { select: { responses: true } },
};

const libraryItemSelect = {
  id: true,
  type: true,
  promptText: true,
  options: true,
  category: true,
  gradeBand: true,
  notes: true,
  status: true,
  source: true,
  createdAt: true,
  updatedAt: true,
  creator: { select: { fullName: true } },
  _count: { select: { prompts: true } },
};

const normalizedText = (value) =>
  String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');
const libraryHash = ({ type, promptText, options = [] }) =>
  crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        type,
        promptText: normalizedText(promptText).toLocaleLowerCase(),
        options: options.map((option) => normalizedText(option).toLocaleLowerCase()),
      }),
    )
    .digest('hex');

const normalizeLibraryContent = (type, row, rowNumber) => {
  const promptText = normalizedText(row.promptText);
  const options = (Array.isArray(row.options) ? row.options : [])
    .map(normalizedText)
    .filter(Boolean);
  const errors = [];
  if (promptText.length < 10) errors.push('Prompt must contain at least 10 characters');
  if (promptText.length > 1000) errors.push('Prompt must contain no more than 1000 characters');
  if (type === 'TEXT' && options.length > 0) errors.push('Plain-text Sparks cannot have options');
  if (type === 'MCQ' && options.length < 2) errors.push('MCQ Sparks require at least two options');
  if (options.length > 8) errors.push('MCQ Sparks can contain no more than eight options');
  if (options.some((option) => option.length > 300)) {
    errors.push('Each option must contain no more than 300 characters');
  }
  if (new Set(options.map((option) => option.toLocaleLowerCase())).size !== options.length) {
    errors.push('Options must not repeat');
  }
  const content = {
    type,
    promptText,
    options,
    category: normalizedText(row.category) || null,
    gradeBand: normalizedText(row.gradeBand) || null,
    notes: normalizedText(row.notes) || null,
  };
  return {
    rowNumber,
    rowId: normalizedText(row.rowId) || String(rowNumber),
    content,
    normalizedHash: libraryHash(content),
    errors,
  };
};

const toLibraryItem = (item) => ({
  id: item.id,
  type: item.type,
  promptText: item.promptText,
  options: Array.isArray(item.options) ? item.options.map(String) : [],
  category: item.category,
  gradeBand: item.gradeBand,
  notes: item.notes,
  status: item.status,
  source: item.source,
  usageCount: item._count?.prompts ?? 0,
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
  creator: item.creator ? { fullName: item.creator.fullName } : null,
});

const responseSelect = {
  id: true,
  responseText: true,
  autoTag: true,
  status: true,
  selectedForWall: true,
  nominatedAt: true,
  submittedAt: true,
  moderatedAt: true,
  metadata: true,
  prompt: {
    select: {
      id: true,
      promptText: true,
      promptDate: true,
      launchAt: true,
      deadlineAt: true,
    },
  },
  classSection: { select: { id: true, displayName: true } },
  student: {
    select: {
      id: true,
      userId: true,
      admissionNo: true,
      user: { select: { fullName: true, avatarUrl: true } },
    },
  },
  nominator: { select: { id: true, fullName: true, kind: true } },
  moderator: { select: { id: true, fullName: true, kind: true } },
};

const promptContent = (prompt) => {
  const metadata = prompt?.metadata && typeof prompt.metadata === 'object' ? prompt.metadata : {};
  const content =
    metadata.sparkContent && typeof metadata.sparkContent === 'object' ? metadata.sparkContent : {};
  return {
    type: ['TEXT', 'MCQ', 'IMAGE'].includes(content.type) ? content.type : 'TEXT',
    imageUrl: typeof content.imageUrl === 'string' ? content.imageUrl : null,
    options: Array.isArray(content.options)
      ? content.options.map((option) => ({
          id: String(option.id),
          text: typeof option.text === 'string' ? option.text : null,
          imageUrl: typeof option.imageUrl === 'string' ? option.imageUrl : null,
        }))
      : [],
  };
};

const promptAudience = (prompt) => {
  const metadata = prompt?.metadata && typeof prompt.metadata === 'object' ? prompt.metadata : {};
  const audience =
    metadata.audience && typeof metadata.audience === 'object' ? metadata.audience : null;
  if (audience?.scope === 'CLASSES' && Array.isArray(audience.classSectionIds)) {
    return {
      scope: 'CLASSES',
      classSectionIds: audience.classSectionIds.map(String),
      classes: Array.isArray(audience.classes) ? audience.classes : [],
    };
  }
  if (prompt.classSection?.id) {
    return {
      scope: 'CLASSES',
      classSectionIds: [prompt.classSection.id],
      classes: [{ id: prompt.classSection.id, displayName: prompt.classSection.displayName }],
    };
  }
  return { scope: 'GLOBAL', classSectionIds: [], classes: [] };
};

const promptTargetsClass = (prompt, classSectionId) => {
  const audience = promptAudience(prompt);
  return audience.scope === 'GLOBAL' || audience.classSectionIds.includes(classSectionId);
};

const promptAvailability = (prompt, now = new Date()) => {
  if (prompt.status === 'ARCHIVED') return 'ARCHIVED';
  if (now < prompt.launchAt) return 'UPCOMING';
  if (now >= prompt.deadlineAt) return 'CLOSED';
  return 'LIVE';
};

const toPrompt = (prompt, now = new Date()) => ({
  id: prompt.id,
  promptText: prompt.promptText,
  promptDate: prompt.promptDate,
  launchAt: prompt.launchAt,
  deadlineAt: prompt.deadlineAt,
  status: prompt.status,
  availability: promptAvailability(prompt, now),
  createdAt: prompt.createdAt,
  ...promptContent(prompt),
  audience: promptAudience(prompt),
  classSection: prompt.classSection
    ? { id: prompt.classSection.id, displayName: prompt.classSection.displayName }
    : null,
  creator: prompt.creator ? { fullName: prompt.creator.fullName } : null,
  _count: prompt._count,
});

const toOwnPrompt = (prompt, now = new Date()) => ({
  id: prompt.id,
  promptText: prompt.promptText,
  promptDate: prompt.promptDate,
  launchAt: prompt.launchAt,
  deadlineAt: prompt.deadlineAt,
  availability: promptAvailability(prompt, now),
  ...promptContent(prompt),
  classSection: prompt.classSection
    ? { id: prompt.classSection.id, displayName: prompt.classSection.displayName }
    : null,
});

const toOwnStreak = (streak) => ({
  currentStreak: streak?.currentStreak ?? 0,
  bestStreak: streak?.bestStreak ?? 0,
  lastParticipationDate: streak?.lastParticipationDate ?? null,
  goldBadgeEarned: streak?.goldBadgeEarned ?? false,
});

const toOwnResponse = (response) =>
  response
    ? {
        id: response.id,
        text: response.responseText,
        autoTag: response.autoTag,
        displayStatus: response.selectedForWall ? 'FEATURED' : 'SUBMITTED',
        submittedAt: response.submittedAt,
        selectedOptionId:
          typeof response.metadata?.selectedOptionId === 'string'
            ? response.metadata.selectedOptionId
            : null,
      }
    : null;

const resolveSparkContent = async (client, input, identity) => {
  const assetIds = [
    input.imageAssetId,
    ...(input.options ?? []).map(({ imageAssetId }) => imageAssetId),
  ].filter(Boolean);
  const uniqueIds = [...new Set(assetIds)];
  if (uniqueIds.length === 0) {
    return { type: input.type, imageUrl: null, options: input.options ?? [] };
  }
  const libraryItems = await client.mediaLibraryItem.findMany({
    where: {
      schoolId: identity.schoolId,
      userId: identity.userId,
      assetId: { in: uniqueIds },
      asset: { kind: 'IMAGE' },
    },
    select: { assetId: true, asset: { select: { url: true } } },
  });
  if (libraryItems.length !== uniqueIds.length) {
    throw new CustomError('One or more Spark images are unavailable in your vault', 404);
  }
  const urls = new Map(libraryItems.map((item) => [item.assetId, item.asset.url]));
  return {
    type: input.type,
    imageUrl: input.imageAssetId ? urls.get(input.imageAssetId) : null,
    options: (input.options ?? []).map(({ imageAssetId, ...option }) => ({
      ...option,
      imageUrl: imageAssetId ? urls.get(imageAssetId) : null,
    })),
  };
};

const toModerationResponse = (response, allowedActions) => ({
  id: response.id,
  responseText: response.responseText,
  autoTag: response.autoTag,
  status: response.status,
  nominatedAt: response.nominatedAt,
  submittedAt: response.submittedAt,
  ...(response.moderatedAt ? { moderatedAt: response.moderatedAt } : {}),
  prompt: {
    promptText: response.prompt.promptText,
    promptDate: response.prompt.promptDate,
  },
  classSection: response.classSection
    ? { id: response.classSection.id, displayName: response.classSection.displayName }
    : null,
  student: {
    userId: response.student.userId,
    kind: 'STUDENT',
    admissionNo: response.student.admissionNo,
    user: { fullName: response.student.user.fullName },
  },
  nominator: response.nominator
    ? {
        userId: response.nominator.id,
        fullName: response.nominator.fullName,
        kind: response.nominator.kind,
      }
    : null,
  moderator: response.moderator
    ? {
        userId: response.moderator.id,
        fullName: response.moderator.fullName,
        kind: response.moderator.kind,
      }
    : null,
  ...(allowedActions ? { allowedActions } : {}),
});

const assertFeatureEnabled = async (client, schoolId) => {
  const feature = await client.featureFlag.findUnique({
    where: { schoolId_key: { schoolId, key: 'spark.enabled' } },
    select: { enabled: true },
  });
  if (!feature?.enabled) throw new CustomError('Spark is not enabled for this school', 409);
};

const schoolSettings = async (client, schoolId) => {
  const [school, features] = await Promise.all([
    client.school.findUnique({
      where: { id: schoolId },
      select: { id: true, timezone: true },
    }),
    client.featureFlag.findMany({
      where: { schoolId, key: { in: ['spark.enabled', 'spark.perClass'] } },
      select: { key: true, enabled: true },
    }),
  ]);
  if (!school) throw new CustomError('School not found', 404);
  const flags = new Map(features.map((feature) => [feature.key, feature.enabled]));
  if (!flags.get('spark.enabled'))
    throw new CustomError('Spark is not enabled for this school', 409);
  return {
    timeZone: school.timezone || DEFAULT_TIME_ZONE,
    perClass: flags.get('spark.perClass') ?? false,
  };
};

const configNumber = async (client, schoolId, key) => {
  const [school, platform] = await Promise.all([
    client.configValue.findFirst({ where: { schoolId, key }, select: { value: true } }),
    client.configValue.findFirst({ where: { schoolId: null, key }, select: { value: true } }),
  ]);
  const fallback = getConfigDefinition(key)?.defaultValue;
  const value = Number(school?.value ?? platform?.value ?? fallback);
  if (!Number.isFinite(value) || value <= 0)
    throw new CustomError(`Invalid Spark config: ${key}`, 409);
  return Math.trunc(value);
};

const currentStudentEnrollment = async (client, identity) => {
  if (identity.kind !== 'STUDENT') throw new CustomError('Student Spark access is required', 403);
  const student = await client.studentProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { status: 'ACTIVE', kind: 'STUDENT' },
    },
    select: {
      id: true,
      userId: true,
      enrollments: {
        where: { isCurrent: true, classSection: { isActive: true, schoolId: identity.schoolId } },
        take: 1,
        select: {
          classSectionId: true,
          classSection: { select: { id: true, displayName: true } },
        },
      },
    },
  });
  if (!student?.enrollments[0])
    throw new CustomError('A current active enrollment is required', 403);
  return { ...student, ...student.enrollments[0] };
};

const teacherProfile = async (client, identity) => {
  if (identity.kind !== 'TEACHER') throw new CustomError('Teacher Spark access is required', 403);
  const teacher = await client.teacherProfile.findFirst({
    where: {
      userId: identity.userId,
      schoolId: identity.schoolId,
      user: { status: 'ACTIVE', kind: 'TEACHER' },
    },
    select: { id: true, userId: true },
  });
  if (!teacher) throw new CustomError('Teacher profile is unavailable', 403);
  return teacher;
};

const teacherAccess = async (client, identity, at = new Date()) => {
  const teacher = await teacherProfile(client, identity);
  const [assignments, subjectMappings] = await Promise.all([
    client.teacherAssignment.findMany({
      where: {
        teacherId: teacher.id,
        role: { in: ['CLASS_TEACHER', 'SUBJECT_TEACHER'] },
        classSection: { schoolId: identity.schoolId, isActive: true },
        ...activeAt(at),
      },
      select: { classSectionId: true, role: true },
    }),
    client.subjectTeacherMapping.findMany({
      where: {
        teacherId: teacher.id,
        classSubject: { classSection: { schoolId: identity.schoolId, isActive: true } },
        ...activeAt(at),
      },
      select: { classSubject: { select: { classSectionId: true } } },
    }),
  ]);
  const classTeacherIds = new Set(
    assignments
      .filter((assignment) => assignment.role === 'CLASS_TEACHER')
      .map((assignment) => assignment.classSectionId),
  );
  const subjectTeacherIds = new Set([
    ...assignments
      .filter((assignment) => assignment.role === 'SUBJECT_TEACHER')
      .map((assignment) => assignment.classSectionId),
    ...subjectMappings.map((mapping) => mapping.classSubject.classSectionId),
  ]);
  return {
    teacher,
    classTeacherIds,
    subjectTeacherIds,
    allClassIds: new Set([...classTeacherIds, ...subjectTeacherIds]),
  };
};

const assertSparkLibraryAccess = async (client, identity) => {
  if (!identity.permissions.includes('spark:moderate')) {
    throw new CustomError('Spark moderation permission is required', 403);
  }
  if (!['TEACHER', 'PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)) {
    throw new CustomError('Spark library access is required', 403);
  }
  await assertFeatureEnabled(client, identity.schoolId);
};

const resolveAuthorAudience = async (client, identity, audience) => {
  const classIds = audience.scope === 'CLASSES' ? audience.classSectionIds : [];
  if (identity.kind === 'TEACHER') {
    if (audience.scope !== 'CLASSES') {
      throw new CustomError('Teachers must select one or more associated classes', 400);
    }
    const access = await teacherAccess(client, identity);
    if (classIds.some((classId) => !access.allClassIds.has(classId))) {
      throw new CustomError('Spark audience includes a class outside this teacher mapping', 403);
    }
  } else if (!['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)) {
    throw new CustomError('Spark prompt authoring access is required', 403);
  }
  if (classIds.length === 0) return [];
  const classes = await client.classSection.findMany({
    where: { id: { in: classIds }, schoolId: identity.schoolId, isActive: true },
    select: { id: true, displayName: true },
  });
  if (classes.length !== classIds.length) {
    throw new CustomError('One or more Spark audience classes were not found', 404);
  }
  return classes;
};

const assertClassTeacher = async (client, identity, classSectionId, at = new Date()) => {
  const access = await teacherAccess(client, identity, at);
  if (!access.classTeacherIds.has(classSectionId)) {
    throw new CustomError('Current Class Teacher access is required', 403);
  }
  return access;
};

const resolvePrompt = async (client, schoolId, classSectionId, promptDate) => {
  const prompts = await client.sparkPrompt.findMany({
    where: {
      schoolId,
      promptDate,
      status: { notIn: ['DRAFT', 'ARCHIVED'] },
    },
    select: promptSelect,
  });
  return (
    prompts.find(
      (prompt) =>
        promptAudience(prompt).scope === 'CLASSES' &&
        promptAudience(prompt).classSectionIds.includes(classSectionId),
    ) ??
    prompts.find((prompt) => promptAudience(prompt).scope === 'GLOBAL') ??
    null
  );
};

const classifyResponse = (text) => {
  const value = text.toLowerCase();
  if (/\b(help|feel|care|kind|together|support|listen)\b/.test(value)) return 'Empathetic';
  if (/\b(because|therefore|reason|evidence|data|compare|analyse|analyze)\b/.test(value)) {
    return 'Analytical';
  }
  if (/\b(imagine|create|design|invent|idea|story|different)\b/.test(value)) return 'Creative';
  return 'Practical';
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
  return [...new Set(assignments.map((assignment) => assignment.teacher.userId))];
};

const notifySparkAudience = async (client, { schoolId, prompt, classSectionIds }) => {
  const audienceSize = await client.studentProfile.count({
    where: {
      schoolId,
      user: { schoolId, status: 'ACTIVE', kind: 'STUDENT' },
      enrollments: {
        some: {
          isCurrent: true,
          classSection: {
            schoolId,
            isActive: true,
            ...(classSectionIds.length > 0 ? { id: { in: classSectionIds } } : {}),
          },
        },
      },
    },
  });
  if (audienceSize === 0) return;
  await client.notification.create({
    data: {
      schoolId,
      category: 'SPARK_ECHO',
      title: 'New Spark activity',
      body: `A Spark activity is scheduled for ${isoDateValue(prompt.promptDate)}.`,
      sourceType: STUDENT_NOTIFICATION_EVENTS.SPARK_SCHEDULED,
      sourceId: prompt.id,
      audienceSize,
      ...buildNotificationAudience(
        classSectionIds.length > 0 ? { classSectionIds } : { allStudents: true },
      ),
    },
  });
};

const auditSpark = (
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

const weekRange = (weekStart) => {
  const start = dateValue(weekStart);
  if (start.getUTCDay() !== 1) throw new CustomError('weekStart must be a Monday', 400);
  return { start, end: new Date(start.getTime() + 7 * DAY_MS) };
};

const mondayFor = (date) => {
  const value = new Date(date);
  const day = value.getUTCDay();
  const offset = day === 0 ? -6 : 1 - day;
  return new Date(value.getTime() + offset * DAY_MS);
};

const selectionTokenFor = (responseId, classSectionId, weekStart) =>
  crypto
    .createHmac('sha256', config.JWT.ACCESS_TOKEN.SECRET)
    .update(`${responseId}:${classSectionId}:${isoDateValue(weekStart)}`)
    .digest('hex');

const blindCandidate = (response, classSectionId, weekStart) => ({
  selectionToken: selectionTokenFor(response.id, classSectionId, weekStart),
  text: response.responseText,
  autoTag: response.autoTag,
  submittedAt: response.submittedAt,
  characterCount: response.responseText.length,
  nominated: Boolean(response.nominatedAt),
});

const revealedSelection = (selection, responses) => ({
  id: selection.id,
  classSectionId: selection.classSectionId,
  weekStart: selection.weekStart,
  namesRevealed: true,
  autoFeatured: selection.autoFeatured,
  lockedAt: selection.lockedAt,
  responses: responses.map((response) => ({
    text: response.responseText,
    autoTag: response.autoTag,
    submittedAt: response.submittedAt,
    nominated: Boolean(response.nominatedAt),
    student: {
      userId: response.student.userId,
      kind: 'STUDENT',
      fullName: response.student.user.fullName,
    },
  })),
});

export class SparkService {
  static async listLibrary(query, actor) {
    const identity = assertTenantIdentity(actor);
    await assertSparkLibraryAccess(prisma, identity);
    const where = {
      schoolId: identity.schoolId,
      ...(query.status !== 'ALL' ? { status: query.status } : {}),
      ...(query.type !== 'ALL' ? { type: query.type } : {}),
      ...(query.search
        ? {
            OR: [
              { promptText: { contains: query.search, mode: 'insensitive' } },
              { category: { contains: query.search, mode: 'insensitive' } },
              { gradeBand: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.sparkLibraryItem.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: query.limit,
        select: libraryItemSelect,
      }),
      prisma.sparkLibraryItem.count({ where }),
    ]);
    return {
      items: items.map(toLibraryItem),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async importLibrary(input, actor) {
    const identity = assertTenantIdentity(actor);
    await assertSparkLibraryAccess(prisma, identity);
    const normalized = input.rows.map((row, index) =>
      normalizeLibraryContent(input.type, row, index + 2),
    );
    const seen = new Map();
    for (const row of normalized) {
      if (seen.has(row.normalizedHash)) {
        row.errors.push(`Duplicates row ${seen.get(row.normalizedHash)}`);
      } else {
        seen.set(row.normalizedHash, row.rowNumber);
      }
    }
    const existing = await prisma.sparkLibraryItem.findMany({
      where: {
        schoolId: identity.schoolId,
        normalizedHash: { in: normalized.map((row) => row.normalizedHash) },
      },
      select: { normalizedHash: true },
    });
    const existingHashes = new Set(existing.map((item) => item.normalizedHash));
    for (const row of normalized) {
      if (existingHashes.has(row.normalizedHash)) {
        row.errors.push('This Spark already exists in the library');
      }
    }
    const errors = normalized
      .filter((row) => row.errors.length)
      .map((row) => ({
        rowNumber: row.rowNumber,
        rowId: row.rowId,
        messages: row.errors,
      }));
    if (errors.length) {
      return {
        importedCount: 0,
        validCount: normalized.length - errors.length,
        errorCount: errors.length,
        errors,
      };
    }
    const created = await prisma.$transaction(async (tx) => {
      const items = [];
      for (const row of normalized) {
        const item = await tx.sparkLibraryItem.create({
          data: {
            schoolId: identity.schoolId,
            createdByUserId: identity.userId,
            ...row.content,
            normalizedHash: row.normalizedHash,
            status: 'DRAFT',
            source: 'IMPORT',
            metadata: {
              importFileName: input.fileName || null,
              importRowNumber: row.rowNumber,
              importRowId: row.rowId,
            },
          },
          select: libraryItemSelect,
        });
        items.push(item);
      }
      await auditSpark(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'CREATE',
        entityType: 'SparkLibraryImport',
        entityId: items[0]?.id ?? null,
        after: {
          importedCount: items.length,
          type: input.type,
          fileName: input.fileName || null,
        },
        source: 'spark-library-import',
      });
      return items;
    });
    return {
      importedCount: created.length,
      validCount: created.length,
      errorCount: 0,
      errors: [],
      items: created.slice(0, 20).map(toLibraryItem),
    };
  }

  static async generateLibrary(input, actor) {
    const identity = assertTenantIdentity(actor);
    await assertSparkLibraryAccess(prisma, identity);
    const generated = await GeminiAIService.generateSparkDrafts(input);
    const normalized = generated.map((row, index) =>
      normalizeLibraryContent(input.type, row, index + 1),
    );
    const invalid = normalized.filter((row) => row.errors.length);
    if (invalid.length) {
      throw new CustomError('AI-generated Sparks did not pass library validation', 502);
    }
    const existing = await prisma.sparkLibraryItem.findMany({
      where: {
        schoolId: identity.schoolId,
        normalizedHash: { in: normalized.map((row) => row.normalizedHash) },
      },
      select: { normalizedHash: true },
    });
    const existingHashes = new Set(existing.map((item) => item.normalizedHash));
    const unique = normalized.filter(
      (row, index, rows) =>
        !existingHashes.has(row.normalizedHash) &&
        rows.findIndex((candidate) => candidate.normalizedHash === row.normalizedHash) === index,
    );
    const created = await prisma.$transaction(async (tx) => {
      const items = [];
      for (const row of unique) {
        items.push(
          await tx.sparkLibraryItem.create({
            data: {
              schoolId: identity.schoolId,
              createdByUserId: identity.userId,
              ...row.content,
              normalizedHash: row.normalizedHash,
              status: 'DRAFT',
              source: 'AI',
              metadata: {
                aiTheme: input.theme,
                aiTone: input.tone,
              },
            },
            select: libraryItemSelect,
          }),
        );
      }
      if (items.length) {
        await auditSpark(tx, {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'CREATE',
          entityType: 'SparkLibraryGeneration',
          entityId: items[0].id,
          after: {
            requestedCount: input.count,
            createdCount: items.length,
            duplicateCount: input.count - items.length,
            type: input.type,
            theme: input.theme,
            gradeBand: input.gradeBand,
          },
          source: 'spark-library-ai',
        });
      }
      return items;
    });
    return {
      requestedCount: input.count,
      createdCount: created.length,
      duplicateCount: input.count - created.length,
      items: created.map(toLibraryItem),
    };
  }

  static async updateLibraryItem(itemId, input, actor) {
    const identity = assertTenantIdentity(actor);
    await assertSparkLibraryAccess(prisma, identity);
    const current = await prisma.sparkLibraryItem.findFirst({
      where: { id: itemId, schoolId: identity.schoolId },
      select: { ...libraryItemSelect, normalizedHash: true },
    });
    if (!current) throw new CustomError('Spark library item not found', 404);
    const normalized = normalizeLibraryContent(current.type, input, 1);
    if (normalized.errors.length) {
      throw new CustomError(normalized.errors.join('. '), 400);
    }
    try {
      const item = await prisma.sparkLibraryItem.update({
        where: { id: itemId },
        data: {
          ...normalized.content,
          normalizedHash: normalized.normalizedHash,
          status: input.status,
        },
        select: libraryItemSelect,
      });
      await auditSpark(prisma, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'UPDATE',
        entityType: 'SparkLibraryItem',
        entityId: item.id,
        after: {
          status: item.status,
          type: item.type,
          promptChanged: current.normalizedHash !== normalized.normalizedHash,
        },
        source: 'spark-library-review',
      });
      return { item: toLibraryItem(item) };
    } catch (error) {
      if (error?.code === 'P2002') {
        throw new CustomError('This Spark already exists in the library', 409);
      }
      throw error;
    }
  }

  static async updateLibraryStatus(input, actor) {
    const identity = assertTenantIdentity(actor);
    await assertSparkLibraryAccess(prisma, identity);
    const count = await prisma.sparkLibraryItem.count({
      where: { id: { in: input.itemIds }, schoolId: identity.schoolId },
    });
    if (count !== input.itemIds.length) {
      throw new CustomError('One or more Spark library items were not found', 404);
    }
    const result = await prisma.sparkLibraryItem.updateMany({
      where: { id: { in: input.itemIds }, schoolId: identity.schoolId },
      data: { status: input.status },
    });
    await auditSpark(prisma, {
      schoolId: identity.schoolId,
      actorUserId: identity.userId,
      action: 'UPDATE',
      entityType: 'SparkLibraryItem',
      entityId: input.itemIds[0],
      after: { itemCount: result.count, status: input.status },
      source: 'spark-library-bulk-status',
    });
    return { updatedCount: result.count, status: input.status };
  }

  static async scheduleLibrary(input, actor) {
    const identity = assertTenantIdentity(actor);
    await assertSparkLibraryAccess(prisma, identity);
    const settings = await schoolSettings(prisma, identity.schoolId);
    const today = formatInTimeZone(new Date(), settings.timeZone, 'yyyy-MM-dd');
    if (input.startDate < today) {
      throw new CustomError('Spark schedules must start today or later', 400);
    }
    const audienceClasses = await resolveAuthorAudience(prisma, identity, input.audience);
    const found = await prisma.sparkLibraryItem.findMany({
      where: {
        id: { in: input.itemIds },
        schoolId: identity.schoolId,
        status: 'READY',
      },
      select: libraryItemSelect,
    });
    if (found.length !== input.itemIds.length) {
      throw new CustomError('All selected Sparks must be marked Ready before scheduling', 409);
    }
    const byId = new Map(found.map((item) => [item.id, item]));
    const items = input.itemIds.map((id) => byId.get(id));
    const horizonEnd = addIsoDays(input.startDate, 730);
    const existing = await prisma.sparkPrompt.findMany({
      where: {
        schoolId: identity.schoolId,
        promptDate: {
          gte: dateValue(input.startDate),
          lte: dateValue(horizonEnd),
        },
        status: { notIn: ['DRAFT', 'ARCHIVED'] },
      },
      select: promptSelect,
    });
    const occupiedByDate = new Map();
    for (const prompt of existing) {
      const key = isoDateValue(prompt.promptDate);
      if (!occupiedByDate.has(key)) occupiedByDate.set(key, []);
      occupiedByDate.get(key).push(promptAudience(prompt));
    }
    const requestedClassIds =
      input.audience.scope === 'CLASSES' ? input.audience.classSectionIds : [];
    const conflicts = (audiences) =>
      audiences.some((audience) => {
        if (input.audience.scope === 'GLOBAL') return audience.scope === 'GLOBAL';
        return (
          audience.scope === 'CLASSES' &&
          audience.classSectionIds.some((classId) => requestedClassIds.includes(classId))
        );
      });
    const excluded = new Set(input.excludedDates);
    const weekdays = new Set(input.weekdays);
    const plan = [];
    let candidate = input.startDate;
    let skippedDateCount = 0;
    for (const item of items) {
      let attempts = 0;
      while (attempts < 731) {
        const day = dateValue(candidate).getUTCDay();
        const blocked =
          !weekdays.has(day) ||
          excluded.has(candidate) ||
          conflicts(occupiedByDate.get(candidate) ?? []);
        if (!blocked) break;
        candidate = addIsoDays(candidate, 1);
        skippedDateCount += 1;
        attempts += 1;
      }
      if (attempts >= 731) {
        throw new CustomError('No available Spark dates were found in the next two years', 409);
      }
      plan.push({
        libraryItemId: item.id,
        promptText: item.promptText,
        type: item.type,
        promptDate: candidate,
      });
      if (!occupiedByDate.has(candidate)) occupiedByDate.set(candidate, []);
      occupiedByDate.get(candidate).push(input.audience);
      candidate = addIsoDays(candidate, 1);
    }
    if (!input.commit) {
      return {
        committed: false,
        scheduledCount: 0,
        skippedDateCount,
        plan,
      };
    }
    const created = await prisma.$transaction(async (tx) => {
      for (const promptDate of [...new Set(plan.map((row) => row.promptDate))].sort()) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`spark-prompt:${identity.schoolId}:${promptDate}`}, 0))`;
      }
      const concurrent = await tx.sparkPrompt.findMany({
        where: {
          schoolId: identity.schoolId,
          promptDate: { in: plan.map((row) => dateValue(row.promptDate)) },
          status: { notIn: ['DRAFT', 'ARCHIVED'] },
        },
        select: promptSelect,
      });
      for (const row of plan) {
        const sameDay = concurrent.filter(
          (prompt) => isoDateValue(prompt.promptDate) === row.promptDate,
        );
        if (conflicts(sameDay.map(promptAudience))) {
          throw new CustomError(
            'The Spark calendar changed while you were reviewing it. Preview the schedule again.',
            409,
          );
        }
      }
      const prompts = [];
      for (const row of plan) {
        const item = byId.get(row.libraryItemId);
        const window = promptWindow(row.promptDate, settings.timeZone);
        const options = (Array.isArray(item.options) ? item.options : []).map((text, index) => ({
          id: `option_${index + 1}`,
          text: String(text),
        }));
        const prompt = await tx.sparkPrompt.create({
          data: {
            schoolId: identity.schoolId,
            classSectionId: requestedClassIds.length === 1 ? requestedClassIds[0] : null,
            libraryItemId: item.id,
            createdByUserId: identity.userId,
            promptText: item.promptText,
            ...window,
            status: 'SCHEDULED',
            metadata: {
              audience: {
                scope: input.audience.scope,
                classSectionIds: requestedClassIds,
                classes: audienceClasses,
              },
              sparkContent: {
                type: item.type,
                imageUrl: null,
                options,
              },
              librarySource: item.source,
            },
          },
          select: promptSelect,
        });
        prompts.push(prompt);
        await notifySparkAudience(tx, {
          schoolId: identity.schoolId,
          prompt,
          classSectionIds: requestedClassIds,
        });
        await auditSpark(tx, {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'CREATE',
          entityType: 'SparkPrompt',
          entityId: prompt.id,
          after: {
            libraryItemId: item.id,
            promptDate: row.promptDate,
            audienceScope: input.audience.scope,
            audienceClassSectionIds: requestedClassIds,
          },
          source: 'spark-library-schedule',
        });
      }
      return prompts;
    });
    return {
      committed: true,
      scheduledCount: created.length,
      skippedDateCount,
      plan,
    };
  }

  static async createPrompt(input, actor, rawIdempotencyKey) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('spark:moderate')) {
      throw new CustomError('Spark moderation permission is required', 403);
    }
    const idempotencyKey = String(rawIdempotencyKey ?? '').trim();
    if (!idempotencyKey || idempotencyKey.length > 160) {
      throw new CustomError('A valid Idempotency-Key header is required', 400);
    }
    const expectedHash = requestHash(input);
    const replay = await prisma.sparkPrompt.findFirst({
      where: { createdByUserId: identity.userId, idempotencyKey },
      select: { ...promptSelect, requestHash: true },
    });
    if (replay) {
      if (replay.requestHash !== expectedHash) {
        throw new CustomError('Idempotency-Key was already used for another Spark prompt', 409);
      }
      const { requestHash: _hash, ...prompt } = replay;
      return { prompt: toPrompt(prompt), idempotentReplay: true };
    }

    const settings = await schoolSettings(prisma, identity.schoolId);
    const audienceClassIds =
      input.audience.scope === 'CLASSES' ? input.audience.classSectionIds : [];
    let audienceClasses = [];
    if (identity.kind === 'TEACHER') {
      if (input.audience.scope !== 'CLASSES') {
        throw new CustomError('Teachers must select one or more associated classes', 400);
      }
      const access = await teacherAccess(prisma, identity);
      if (audienceClassIds.some((classId) => !access.allClassIds.has(classId))) {
        throw new CustomError('Spark audience includes a class outside this teacher mapping', 403);
      }
    } else if (!['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)) {
      throw new CustomError('Spark prompt authoring access is required', 403);
    }
    if (audienceClassIds.length > 0) {
      audienceClasses = await prisma.classSection.findMany({
        where: {
          id: { in: audienceClassIds },
          schoolId: identity.schoolId,
          isActive: true,
        },
        select: { id: true, displayName: true },
      });
      if (audienceClasses.length !== audienceClassIds.length) {
        throw new CustomError('One or more Spark audience classes were not found', 404);
      }
    }

    const sparkContent = await resolveSparkContent(prisma, input, identity);
    const window = promptWindow(input.promptDate, settings.timeZone);
    try {
      return await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`spark-prompt:${identity.schoolId}:${input.promptDate}`}, 0))`;
        const sameDay = await tx.sparkPrompt.findMany({
          where: {
            schoolId: identity.schoolId,
            promptDate: window.promptDate,
            status: { notIn: ['DRAFT', 'ARCHIVED'] },
          },
          select: promptSelect,
        });
        const conflicts = sameDay.some((prompt) => {
          const audience = promptAudience(prompt);
          if (input.audience.scope === 'GLOBAL') return audience.scope === 'GLOBAL';
          return (
            audience.scope === 'CLASSES' &&
            audience.classSectionIds.some((classId) => audienceClassIds.includes(classId))
          );
        });
        if (conflicts) {
          throw new CustomError(
            'A Spark prompt already exists for part of this audience and date',
            409,
          );
        }
        const prompt = await tx.sparkPrompt.create({
          data: {
            schoolId: identity.schoolId,
            classSectionId: audienceClassIds.length === 1 ? audienceClassIds[0] : null,
            createdByUserId: identity.userId,
            idempotencyKey,
            requestHash: expectedHash,
            promptText: input.promptText,
            ...window,
            status: 'SCHEDULED',
            metadata: {
              audience: {
                scope: input.audience.scope,
                classSectionIds: audienceClassIds,
                classes: audienceClasses,
              },
              sparkContent,
            },
          },
          select: promptSelect,
        });
        await notifySparkAudience(tx, {
          schoolId: identity.schoolId,
          prompt,
          classSectionIds: audienceClassIds,
        });
        await auditSpark(tx, {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'CREATE',
          entityType: 'SparkPrompt',
          entityId: prompt.id,
          after: {
            id: prompt.id,
            audienceScope: input.audience.scope,
            audienceClassSectionIds: audienceClassIds,
            promptDate: input.promptDate,
            promptType: input.type,
            hasPromptText: true,
          },
          source: 'spark-prompt-authoring',
        });
        return { prompt: toPrompt(prompt), idempotentReplay: false };
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        const concurrent = await prisma.sparkPrompt.findFirst({
          where: { createdByUserId: identity.userId, idempotencyKey },
          select: { ...promptSelect, requestHash: true },
        });
        if (concurrent?.requestHash === expectedHash) {
          const { requestHash: _hash, ...prompt } = concurrent;
          return { prompt: toPrompt(prompt), idempotentReplay: true };
        }
        throw new CustomError('A Spark prompt already exists for this audience and date', 409);
      }
      throw error;
    }
  }

  static async listPrompts(query, actor) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('spark:moderate')) {
      throw new CustomError('Spark moderation permission is required', 403);
    }
    await assertFeatureEnabled(prisma, identity.schoolId);
    let classIds = null;
    if (identity.kind === 'TEACHER') {
      const access = await teacherAccess(prisma, identity);
      if (access.allClassIds.size === 0)
        throw new CustomError('Mapped teacher access is required', 403);
      classIds = [...access.allClassIds];
      if (query.classSectionId && !access.allClassIds.has(query.classSectionId)) {
        throw new CustomError('Spark class not found', 404);
      }
    } else if (!['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)) {
      throw new CustomError('Spark prompt access is required', 403);
    }
    const where = {
      schoolId: identity.schoolId,
      promptDate: { gte: dateValue(query.from), lte: dateValue(query.to) },
      status: { not: 'ARCHIVED' },
    };
    const skip = (query.page - 1) * query.limit;
    const allItems = await prisma.sparkPrompt.findMany({
      where,
      orderBy: [{ promptDate: 'desc' }, { classSectionId: 'asc' }, { id: 'asc' }],
      select: promptSelect,
    });
    const visible = allItems.filter((prompt) => {
      const audience = promptAudience(prompt);
      if (query.classSectionId) return promptTargetsClass(prompt, query.classSectionId);
      if (!classIds) return true;
      return (
        audience.scope === 'GLOBAL' ||
        audience.classSectionIds.some((classId) => classIds.includes(classId))
      );
    });
    const items = visible.slice(skip, skip + query.limit);
    const responseCounts = items.length
      ? await prisma.sparkResponse.groupBy({
          by: ['promptId'],
          where: {
            promptId: { in: items.map(({ id }) => id) },
            ...(classIds ? { classSectionId: { in: classIds } } : {}),
          },
          _count: { _all: true },
        })
      : [];
    const countsByPrompt = new Map(responseCounts.map((item) => [item.promptId, item._count._all]));
    const total = visible.length;
    return {
      items: items.map((prompt) =>
        toPrompt({
          ...prompt,
          _count: { responses: countsByPrompt.get(prompt.id) ?? 0 },
        }),
      ),
      pagination: pagination({ page: query.page, limit: query.limit, total, count: items.length }),
    };
  }

  static async promptActivity(promptId, query, actor) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('spark:moderate')) {
      throw new CustomError('Spark activity access is required', 403);
    }
    await assertFeatureEnabled(prisma, identity.schoolId);
    const prompt = await prisma.sparkPrompt.findFirst({
      where: { id: promptId, schoolId: identity.schoolId, status: { not: 'ARCHIVED' } },
      select: promptSelect,
    });
    if (!prompt) throw new CustomError('Spark prompt not found', 404);
    const audience = promptAudience(prompt);
    let classes = await prisma.classSection.findMany({
      where:
        audience.scope === 'GLOBAL'
          ? { schoolId: identity.schoolId, isActive: true }
          : { schoolId: identity.schoolId, id: { in: audience.classSectionIds } },
      orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      select: { id: true, displayName: true },
    });
    if (identity.kind === 'TEACHER') {
      const access = await teacherAccess(prisma, identity);
      classes = classes.filter(({ id }) => access.allClassIds.has(id));
      if (classes.length === 0) throw new CustomError('Spark prompt not found', 404);
    } else if (!['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)) {
      throw new CustomError('Spark activity access is required', 403);
    }
    const classIds = classes.map(({ id }) => id);
    if (query.classSectionId && !classIds.includes(query.classSectionId)) {
      throw new CustomError('Spark class activity not found', 404);
    }
    const summaryResponseWhere = {
      promptId,
      classSectionId: { in: classIds },
    };
    const respondentWhere = {
      promptId,
      classSectionId: {
        in: query.classSectionId ? [query.classSectionId] : classIds,
      },
      ...(query.status === 'ALL' ? {} : { status: query.status }),
    };
    const content = promptContent(prompt);
    const skip = (query.page - 1) * query.limit;
    const [eligibleCount, statusGroups, responses, total, ...optionCounts] =
      await prisma.$transaction([
        prisma.studentEnrollment.count({
          where: {
            classSectionId: { in: classIds },
            isCurrent: true,
            student: { user: { status: 'ACTIVE', kind: 'STUDENT' } },
          },
        }),
        prisma.sparkResponse.groupBy({
          by: ['status'],
          where: summaryResponseWhere,
          _count: { _all: true },
        }),
        prisma.sparkResponse.findMany({
          where: respondentWhere,
          skip,
          take: query.limit,
          orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
          select: {
            id: true,
            responseText: true,
            status: true,
            selectedForWall: true,
            submittedAt: true,
            metadata: true,
            classSection: { select: { id: true, displayName: true } },
            student: {
              select: {
                userId: true,
                admissionNo: true,
                user: { select: { fullName: true } },
              },
            },
          },
        }),
        prisma.sparkResponse.count({ where: respondentWhere }),
        ...content.options.map((option) =>
          prisma.sparkResponse.count({
            where: {
              ...summaryResponseWhere,
              metadata: {
                path: ['selectedOptionId'],
                equals: option.id,
              },
            },
          }),
        ),
      ]);
    const statusCounts = new Map(statusGroups.map(({ status, _count }) => [status, _count._all]));
    const statuses = Object.fromEntries(
      ['PENDING', 'APPROVED', 'SKIPPED', 'SELECTED_FOR_WALL', 'ARCHIVED'].map((status) => [
        status,
        statusCounts.get(status) ?? 0,
      ]),
    );
    const responded = Object.values(statuses).reduce((sum, count) => sum + count, 0);
    return {
      prompt: toPrompt(prompt),
      scope: {
        classSectionIds: classIds,
        classes,
        visibility: identity.kind === 'TEACHER' ? 'ASSOCIATED_CLASSES' : 'FULL_AUDIENCE',
      },
      summary: {
        eligible: eligibleCount,
        responded,
        notResponded: Math.max(0, eligibleCount - responded),
        responseRate: eligibleCount === 0 ? 0 : Math.round((responded / eligibleCount) * 100),
        statuses,
      },
      optionDistribution: content.options.map((option, index) => {
        const count = optionCounts[index] ?? 0;
        return {
          ...option,
          count,
          percentage: responded === 0 ? 0 : Math.round((count / responded) * 100),
        };
      }),
      respondents: responses.map((response) => ({
        id: response.id,
        response: {
          text: response.responseText,
          selectedOption:
            content.options.find(
              (option) =>
                option.id ===
                (typeof response.metadata?.selectedOptionId === 'string'
                  ? response.metadata.selectedOptionId
                  : null),
            ) ?? null,
        },
        student: {
          userId: response.student.userId,
          kind: 'STUDENT',
          fullName: response.student.user.fullName,
        },
        admissionNo: response.student.admissionNo,
        classSection: response.classSection,
        submittedAt: response.submittedAt,
        status: response.status,
        selectedForWall: response.selectedForWall,
        selectedOptionId:
          typeof response.metadata?.selectedOptionId === 'string'
            ? response.metadata.selectedOptionId
            : null,
      })),
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: responses.length,
      }),
    };
  }

  static async today(actor) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('spark:participate')) {
      throw new CustomError('Spark participation permission is required', 403);
    }
    const settings = await schoolSettings(prisma, identity.schoolId);
    const enrollment = await currentStudentEnrollment(prisma, identity);
    const today = formatInTimeZone(new Date(), settings.timeZone, 'yyyy-MM-dd');
    const prompt = await resolvePrompt(
      prisma,
      identity.schoolId,
      enrollment.classSectionId,
      dateValue(today),
    );
    const calendarFrom = addIsoDays(today, -364);
    const [streak, calendarResponses] = await Promise.all([
      prisma.sparkStreak.findUnique({
        where: { studentId: enrollment.id },
        select: {
          currentStreak: true,
          bestStreak: true,
          lastParticipationDate: true,
          goldBadgeEarned: true,
        },
      }),
      prisma.sparkResponse.findMany({
        where: {
          studentId: enrollment.id,
          prompt: {
            schoolId: identity.schoolId,
            promptDate: {
              gte: dateValue(calendarFrom),
              lte: dateValue(today),
            },
          },
        },
        orderBy: { prompt: { promptDate: 'asc' } },
        select: { prompt: { select: { promptDate: true } } },
      }),
    ]);
    const participationCalendar = {
      from: calendarFrom,
      to: today,
      dates: [
        ...new Set(
          calendarResponses.map(({ prompt: rowPrompt }) => isoDateValue(rowPrompt.promptDate)),
        ),
      ],
    };
    if (!prompt) {
      return {
        prompt: null,
        ownResponse: null,
        classResponseRate: { responded: 0, total: 0, percentage: 0 },
        streak: toOwnStreak(streak),
        participationCalendar,
        classSection: enrollment.classSection,
      };
    }
    const [ownResponse, responded, total] = await prisma.$transaction([
      prisma.sparkResponse.findUnique({
        where: { promptId_studentId: { promptId: prompt.id, studentId: enrollment.id } },
        select: responseSelect,
      }),
      prisma.sparkResponse.count({
        where: { promptId: prompt.id, classSectionId: enrollment.classSectionId },
      }),
      prisma.studentEnrollment.count({
        where: {
          classSectionId: enrollment.classSectionId,
          isCurrent: true,
          student: { user: { status: 'ACTIVE', kind: 'STUDENT' } },
        },
      }),
    ]);
    return {
      prompt: toOwnPrompt(prompt),
      ownResponse: toOwnResponse(ownResponse),
      classResponseRate: {
        responded,
        total,
        percentage: total === 0 ? 0 : Math.round((responded / total) * 100),
      },
      streak: toOwnStreak(streak),
      participationCalendar,
      classSection: enrollment.classSection,
    };
  }

  static async submitResponse(promptId, input, actor) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('spark:participate')) {
      throw new CustomError('Spark participation permission is required', 403);
    }
    const settings = await schoolSettings(prisma, identity.schoolId);
    const enrollment = await currentStudentEnrollment(prisma, identity);
    const expectedHash = requestHash(input);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`spark:${promptId}:${enrollment.id}`}, 0))`;
      const requested = await tx.sparkPrompt.findFirst({
        where: {
          id: promptId,
          schoolId: identity.schoolId,
          status: { notIn: ['DRAFT', 'ARCHIVED'] },
        },
        select: promptSelect,
      });
      if (!requested) throw new CustomError('Spark prompt not found', 404);
      const canonical = await resolvePrompt(
        tx,
        identity.schoolId,
        enrollment.classSectionId,
        requested.promptDate,
      );
      if (!canonical || canonical.id !== requested.id)
        throw new CustomError('Spark prompt not found', 404);
      const now = new Date();
      if (now < requested.launchAt) throw new CustomError('Spark prompt is not open yet', 409);
      if (now >= requested.deadlineAt)
        throw new CustomError('Spark prompt deadline has passed', 409);
      const content = promptContent(requested);
      const optionBased = content.options.length > 0;
      if (optionBased && !input.selectedOptionId) {
        throw new CustomError('Select one Spark option', 400);
      }
      if (!optionBased && !input.text) {
        throw new CustomError('Write a Spark response', 400);
      }
      const selectedOption = optionBased
        ? content.options.find((option) => option.id === input.selectedOptionId)
        : null;
      if (optionBased && !selectedOption) {
        throw new CustomError('Selected Spark option is invalid', 400);
      }
      const responseText = optionBased
        ? selectedOption.text || 'Image option selected'
        : input.text;

      const existing = await tx.sparkResponse.findUnique({
        where: { promptId_studentId: { promptId, studentId: enrollment.id } },
        select: { ...responseSelect, requestHash: true },
      });
      if (existing) {
        if (existing.requestHash !== expectedHash) {
          throw new CustomError('Spark response was already submitted for this prompt', 409);
        }
        const { requestHash: _hash, ...response } = existing;
        const streak = await tx.sparkStreak.findUnique({ where: { studentId: enrollment.id } });
        return {
          response: toOwnResponse(response),
          streak: toOwnStreak(streak),
          goldBadgeEarnedNow: false,
          idempotentReplay: true,
        };
      }

      const response = await tx.sparkResponse.create({
        data: {
          promptId,
          studentId: enrollment.id,
          classSectionId: enrollment.classSectionId,
          requestHash: expectedHash,
          responseText,
          autoTag: optionBased ? 'Selected option' : classifyResponse(responseText),
          metadata: optionBased ? { selectedOptionId: selectedOption.id } : undefined,
        },
        select: responseSelect,
      });
      const previous = await tx.sparkStreak.findUnique({ where: { studentId: enrollment.id } });
      const distance = previous?.lastParticipationDate
        ? dayDistance(requested.promptDate, previous.lastParticipationDate)
        : null;
      const currentStreak =
        distance === 1 ? previous.currentStreak + 1 : distance === 0 ? previous.currentStreak : 1;
      const bestStreak = Math.max(previous?.bestStreak ?? 0, currentStreak);
      const [goldThreshold, privateThreshold] = await Promise.all([
        configNumber(tx, identity.schoolId, 'spark.goldBadge.streakDays'),
        configNumber(tx, identity.schoolId, 'spark.privateBadge.streakDays'),
      ]);
      const qualifiesForGold = currentStreak >= goldThreshold;
      const streak = await tx.sparkStreak.upsert({
        where: { studentId: enrollment.id },
        create: {
          studentId: enrollment.id,
          currentStreak,
          bestStreak,
          lastParticipationDate: requested.promptDate,
          goldBadgeEarned: qualifiesForGold,
        },
        update: {
          currentStreak,
          bestStreak,
          lastParticipationDate: requested.promptDate,
          goldBadgeEarned: previous?.goldBadgeEarned || qualifiesForGold,
        },
      });
      await tx.activityEvent.createMany({
        data: [
          {
            schoolId: identity.schoolId,
            studentId: enrollment.id,
            type: 'SPARK_ATTEMPTED',
            sourceType: 'SPARK_RESPONSE',
            sourceId: response.id,
            participationUnits: 1,
          },
        ],
        skipDuplicates: true,
      });
      const existingPrivateBadge = await tx.badgeAward.findFirst({
        where: { studentId: enrollment.id, type: 'SPARK_PRIVATE_STREAK' },
        select: { id: true },
      });
      if (currentStreak >= privateThreshold && !existingPrivateBadge) {
        const privateBadge = await tx.badgeAward.create({
          data: {
            studentId: enrollment.id,
            type: 'SPARK_PRIVATE_STREAK',
            label: `${privateThreshold}-day Spark streak`,
            visibility: 'PRIVATE',
            permanent: true,
            metadata: { streakDays: privateThreshold },
          },
          select: { id: true },
        });
        await tx.activityEvent.create({
          data: {
            schoolId: identity.schoolId,
            studentId: enrollment.id,
            type: 'BADGE_EARNED',
            sourceType: 'SPARK_PRIVATE_STREAK',
            sourceId: privateBadge.id,
            reason: `${privateThreshold}-day Spark participation milestone`,
            metadata: { streakDays: privateThreshold },
          },
        });
        await tx.notification.create({
          data: {
            schoolId: identity.schoolId,
            category: 'SPARK_ECHO',
            title: 'Spark streak milestone',
            body: `A ${privateThreshold}-day Spark streak earned a private profile badge.`,
            sourceType: 'SPARK_PRIVATE_STREAK',
            sourceId: privateBadge.id,
            recipients: { create: { studentId: enrollment.id } },
          },
        });
      }
      let goldBadgeEarnedNow = false;
      if (qualifiesForGold && !previous?.goldBadgeEarned) {
        const badge = await tx.badgeAward.createMany({
          data: [
            {
              studentId: enrollment.id,
              type: 'SPARK_GOLD_STREAK',
              label: `${goldThreshold}-day Spark Gold streak`,
              visibility: 'SCHOOL',
              permanent: true,
              metadata: { streakDays: goldThreshold },
            },
          ],
          skipDuplicates: true,
        });
        goldBadgeEarnedNow = badge.count === 1;
        if (goldBadgeEarnedNow) {
          await tx.activityEvent.createMany({
            data: [
              {
                schoolId: identity.schoolId,
                studentId: enrollment.id,
                type: 'SPARK_STREAK_BADGE',
                sourceType: 'SPARK_STREAK',
                sourceId: streak.id,
                participationUnits: 0,
              },
            ],
            skipDuplicates: true,
          });
          const teacherUserIds = await currentClassTeacherUserIds(
            tx,
            identity.schoolId,
            enrollment.classSectionId,
          );
          await tx.notification.create({
            data: {
              schoolId: identity.schoolId,
              category: 'SPARK_ECHO',
              title: 'Spark Gold streak',
              body: `A ${goldThreshold}-day Spark participation streak earned a permanent Gold badge.`,
              sourceType: 'SPARK_GOLD_BADGE',
              sourceId: streak.id,
              recipients: {
                create: [
                  { studentId: enrollment.id },
                  ...teacherUserIds.map((userId) => ({ userId })),
                ],
              },
            },
          });
        }
      }
      await auditSpark(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'CREATE',
        entityType: 'SparkResponse',
        entityId: response.id,
        after: {
          id: response.id,
          promptId,
          classSectionId: enrollment.classSectionId,
          autoTag: response.autoTag,
          currentStreak,
          goldBadgeEarnedNow,
        },
        source: 'spark-participation',
      });
      return {
        response: toOwnResponse(response),
        streak: toOwnStreak(streak),
        goldBadgeEarnedNow,
        idempotentReplay: false,
      };
    });
  }

  static async listModeration(query, actor) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('spark:moderate')) {
      throw new CustomError('Spark moderation permission is required', 403);
    }
    await assertFeatureEnabled(prisma, identity.schoolId);
    const access = await teacherAccess(prisma, identity);
    if (access.allClassIds.size === 0)
      throw new CustomError('Mapped teacher access is required', 403);
    if (query.classSectionId && !access.allClassIds.has(query.classSectionId)) {
      throw new CustomError('Spark class not found', 404);
    }
    const classIds = query.classSectionId ? [query.classSectionId] : [...access.allClassIds];
    const where = {
      classSectionId: { in: classIds },
      prompt: { schoolId: identity.schoolId },
      ...(query.status === 'ALL' ? {} : { status: query.status }),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.sparkResponse.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
        select: responseSelect,
      }),
      prisma.sparkResponse.count({ where }),
    ]);
    return {
      items: items.map((response) => ({
        ...toModerationResponse(
          response,
          access.classTeacherIds.has(response.classSection.id)
            ? ['APPROVE', 'SKIP', 'NOMINATE']
            : ['NOMINATE'],
        ),
      })),
      pagination: pagination({ page: query.page, limit: query.limit, total, count: items.length }),
    };
  }

  static async moderateResponse(responseId, input, actor) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('spark:moderate')) {
      throw new CustomError('Spark moderation permission is required', 403);
    }
    await assertFeatureEnabled(prisma, identity.schoolId);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`spark-response:${responseId}`}, 0))`;
      const response = await tx.sparkResponse.findFirst({
        where: { id: responseId, prompt: { schoolId: identity.schoolId } },
        select: responseSelect,
      });
      if (!response?.classSection) throw new CustomError('Spark response not found', 404);
      const access = await teacherAccess(tx, identity);
      const isClassTeacher = access.classTeacherIds.has(response.classSection.id);
      const isSubjectTeacher = access.subjectTeacherIds.has(response.classSection.id);
      if (!isClassTeacher && !isSubjectTeacher)
        throw new CustomError('Spark response not found', 404);

      if (input.action === 'NOMINATE') {
        if (response.nominatedAt) {
          return {
            response: toModerationResponse(
              response,
              isClassTeacher ? ['APPROVE', 'SKIP', 'NOMINATE'] : ['NOMINATE'],
            ),
            idempotentReplay: true,
          };
        }
        const nominated = await tx.sparkResponse.update({
          where: { id: response.id },
          data: { nominatedByUserId: identity.userId, nominatedAt: new Date() },
          select: responseSelect,
        });
        await auditSpark(tx, {
          schoolId: identity.schoolId,
          actorUserId: identity.userId,
          action: 'UPDATE',
          entityType: 'SparkResponse',
          entityId: response.id,
          after: { id: response.id, nominated: true, classSectionId: response.classSection.id },
          source: 'spark-nomination',
        });
        return {
          response: toModerationResponse(
            nominated,
            isClassTeacher ? ['APPROVE', 'SKIP', 'NOMINATE'] : ['NOMINATE'],
          ),
          idempotentReplay: false,
        };
      }

      if (!isClassTeacher) throw new CustomError('Current Class Teacher access is required', 403);
      const targetStatus = input.action === 'APPROVE' ? 'APPROVED' : 'SKIPPED';
      if (response.status === targetStatus) {
        return {
          response: toModerationResponse(response, ['APPROVE', 'SKIP', 'NOMINATE']),
          idempotentReplay: true,
        };
      }
      if (response.status !== 'PENDING') {
        throw new CustomError('Spark response was already moderated', 409);
      }
      const moderated = await tx.sparkResponse.update({
        where: { id: response.id },
        data: {
          status: targetStatus,
          moderatedByUserId: identity.userId,
          moderatedAt: new Date(),
        },
        select: responseSelect,
      });
      await auditSpark(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: input.action === 'APPROVE' ? 'APPROVE' : 'UPDATE',
        entityType: 'SparkResponse',
        entityId: response.id,
        after: { id: response.id, status: targetStatus, classSectionId: response.classSection.id },
        source: 'spark-moderation',
      });
      return {
        response: toModerationResponse(moderated, ['APPROVE', 'SKIP', 'NOMINATE']),
        idempotentReplay: false,
      };
    });
  }

  static async getWallSelection(query, actor) {
    const identity = assertTenantIdentity(actor);
    await assertFeatureEnabled(prisma, identity.schoolId);
    await assertClassTeacher(prisma, identity, query.classSectionId);
    const range = weekRange(query.weekStart);
    const [responses, selection] = await Promise.all([
      prisma.sparkResponse.findMany({
        where: {
          classSectionId: query.classSectionId,
          prompt: {
            schoolId: identity.schoolId,
            promptDate: { gte: range.start, lt: range.end },
          },
          status: { in: ['APPROVED', 'SELECTED_FOR_WALL'] },
        },
        orderBy: [
          { nominatedAt: { sort: 'desc', nulls: 'last' } },
          { submittedAt: 'asc' },
          { id: 'asc' },
        ],
        select: responseSelect,
      }),
      prisma.sparkWallSelection.findUnique({
        where: {
          classSectionId_weekStart: {
            classSectionId: query.classSectionId,
            weekStart: range.start,
          },
        },
      }),
    ]);
    if (selection?.lockedAt) {
      const chosen = selection.responseIds
        .map((id) => responses.find((response) => response.id === id))
        .filter(Boolean);
      return {
        candidates: [],
        selection: revealedSelection(selection, chosen),
        namesHidden: false,
      };
    }
    return {
      candidates: responses.map((response) =>
        blindCandidate(response, query.classSectionId, range.start),
      ),
      selection: selection
        ? {
            id: selection.id,
            classSectionId: selection.classSectionId,
            weekStart: selection.weekStart,
            selectionTokens: selection.responseIds.map((responseId) =>
              selectionTokenFor(responseId, query.classSectionId, range.start),
            ),
            namesRevealed: false,
            autoFeatured: false,
            lockedAt: null,
          }
        : null,
      namesHidden: true,
    };
  }

  static async saveWallSelection(input, actor) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('spark:moderate')) {
      throw new CustomError('Spark moderation permission is required', 403);
    }
    await assertFeatureEnabled(prisma, identity.schoolId);
    await assertClassTeacher(prisma, identity, input.classSectionId);
    const maximum = Math.min(
      3,
      await configNumber(prisma, identity.schoolId, 'spark.wall.picksPerClassWeek'),
    );
    if (input.selectionTokens.length > maximum) {
      throw new CustomError(`At most ${maximum} Spark responses may be selected`, 400);
    }
    const range = weekRange(input.weekStart);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`spark-selection:${input.classSectionId}:${input.weekStart}`}, 0))`;
      const existing = await tx.sparkWallSelection.findUnique({
        where: {
          classSectionId_weekStart: {
            classSectionId: input.classSectionId,
            weekStart: range.start,
          },
        },
      });
      if (existing?.lockedAt) throw new CustomError('Spark Wall selection is already locked', 409);
      const candidates = await tx.sparkResponse.findMany({
        where: {
          classSectionId: input.classSectionId,
          status: 'APPROVED',
          prompt: {
            schoolId: identity.schoolId,
            promptDate: { gte: range.start, lt: range.end },
          },
        },
        select: { id: true },
      });
      const byToken = new Map(
        candidates.map((response) => [
          selectionTokenFor(response.id, input.classSectionId, range.start),
          response.id,
        ]),
      );
      const responseIds = input.selectionTokens.map((token) => byToken.get(token)).filter(Boolean);
      if (responseIds.length !== input.selectionTokens.length) {
        throw new CustomError('One or more Spark selections are unavailable', 404);
      }
      const selection = await tx.sparkWallSelection.upsert({
        where: {
          classSectionId_weekStart: {
            classSectionId: input.classSectionId,
            weekStart: range.start,
          },
        },
        create: {
          classSectionId: input.classSectionId,
          weekStart: range.start,
          selectedByUserId: identity.userId,
          responseIds,
        },
        update: {
          selectedByUserId: identity.userId,
          responseIds,
          autoFeatured: false,
        },
      });
      await tx.sparkResponse.updateMany({
        where: {
          classSectionId: input.classSectionId,
          prompt: { promptDate: { gte: range.start, lt: range.end } },
        },
        data: { nameHiddenDuringSelection: true },
      });
      await auditSpark(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'UPDATE',
        entityType: 'SparkWallSelection',
        entityId: selection.id,
        after: {
          id: selection.id,
          classSectionId: input.classSectionId,
          weekStart: input.weekStart,
          selectionCount: responseIds.length,
          selectionDigest: requestHash([...responseIds].sort()),
          namesRevealed: false,
        },
        source: 'spark-blind-selection',
      });
      return {
        id: selection.id,
        classSectionId: selection.classSectionId,
        weekStart: selection.weekStart,
        selectionTokens: responseIds.map((responseId) =>
          selectionTokenFor(responseId, input.classSectionId, range.start),
        ),
        namesRevealed: false,
        autoFeatured: false,
        lockedAt: null,
      };
    });
  }

  static async lockWallSelection(selectionId, actor) {
    const identity = assertTenantIdentity(actor);
    if (!identity.permissions.includes('spark:moderate')) {
      throw new CustomError('Spark moderation permission is required', 403);
    }
    await assertFeatureEnabled(prisma, identity.schoolId);
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`spark-selection-id:${selectionId}`}, 0))`;
      const selection = await tx.sparkWallSelection.findFirst({
        where: { id: selectionId, classSection: { schoolId: identity.schoolId } },
        include: { classSection: { select: { id: true } } },
      });
      if (!selection) throw new CustomError('Spark Wall selection not found', 404);
      await assertClassTeacher(tx, identity, selection.classSectionId);
      const responses = await tx.sparkResponse.findMany({
        where: {
          id: { in: selection.responseIds },
          classSectionId: selection.classSectionId,
          status: { in: ['APPROVED', 'SELECTED_FOR_WALL'] },
        },
        select: responseSelect,
      });
      if (responses.length !== selection.responseIds.length || responses.length === 0) {
        throw new CustomError('Spark Wall selection is incomplete', 409);
      }
      if (selection.lockedAt) {
        return { selection: revealedSelection(selection, responses), idempotentReplay: true };
      }
      const lockedAt = new Date();
      const updated = await tx.sparkWallSelection.update({
        where: { id: selection.id },
        data: { namesRevealed: true, lockedAt },
      });
      await tx.sparkResponse.updateMany({
        where: { id: { in: selection.responseIds } },
        data: {
          status: 'SELECTED_FOR_WALL',
          selectedForWall: true,
          nameHiddenDuringSelection: true,
        },
      });
      await auditSpark(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'APPROVE',
        entityType: 'SparkWallSelection',
        entityId: selection.id,
        after: {
          id: selection.id,
          classSectionId: selection.classSectionId,
          responseIds: selection.responseIds,
          namesRevealed: true,
          lockedAt,
        },
        source: 'spark-selection-lock',
      });
      return { selection: revealedSelection(updated, responses), idempotentReplay: false };
    });
  }

  static async scanFallbacks(actor = null, { system = false } = {}) {
    const identity = system ? null : assertTenantIdentity(actor);
    if (!system && !['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind)) {
      throw new CustomError('School administrator access is required', 403);
    }
    const schoolIds = system
      ? (
          await prisma.featureFlag.findMany({
            where: { key: 'spark.enabled', enabled: true },
            select: { schoolId: true },
          })
        ).map((feature) => feature.schoolId)
      : [identity.schoolId];
    const cutoff = new Date(Date.now() - FALLBACK_AFTER_MS);
    const candidates = await prisma.sparkResponse.findMany({
      where: {
        classSectionId: { not: null },
        status: 'APPROVED',
        selectedForWall: false,
        prompt: {
          schoolId: { in: schoolIds },
          deadlineAt: { lte: cutoff },
          promptDate: { gte: new Date(Date.now() - 14 * DAY_MS) },
        },
      },
      orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        responseText: true,
        classSectionId: true,
        prompt: { select: { schoolId: true, promptDate: true } },
      },
    });
    const groups = new Map();
    for (const response of candidates) {
      const weekStart = mondayFor(response.prompt.promptDate);
      const key = `${response.classSectionId}:${isoDateValue(weekStart)}`;
      if (!groups.has(key)) {
        groups.set(key, {
          schoolId: response.prompt.schoolId,
          classSectionId: response.classSectionId,
          weekStart,
          responses: [],
        });
      }
      groups.get(key).responses.push(response);
    }
    let createdCount = 0;
    let skippedCount = 0;
    for (const group of groups.values()) {
      const existing = await prisma.sparkWallSelection.findUnique({
        where: {
          classSectionId_weekStart: {
            classSectionId: group.classSectionId,
            weekStart: group.weekStart,
          },
        },
        select: { id: true },
      });
      if (existing) {
        skippedCount += 1;
        continue;
      }
      const maximum = Math.min(
        3,
        await configNumber(prisma, group.schoolId, 'spark.wall.picksPerClassWeek'),
      );
      const responseIds = [...group.responses]
        .sort(
          (left, right) =>
            right.responseText.length - left.responseText.length || left.id.localeCompare(right.id),
        )
        .slice(0, maximum)
        .map((response) => response.id);
      if (responseIds.length === 0) continue;
      await prisma.$transaction(async (tx) => {
        const selection = await tx.sparkWallSelection.create({
          data: {
            classSectionId: group.classSectionId,
            weekStart: group.weekStart,
            responseIds,
            namesRevealed: true,
            autoFeatured: true,
            lockedAt: new Date(),
          },
        });
        await tx.sparkResponse.updateMany({
          where: { id: { in: responseIds } },
          data: {
            status: 'SELECTED_FOR_WALL',
            selectedForWall: true,
            nameHiddenDuringSelection: true,
          },
        });
        await auditSpark(tx, {
          schoolId: group.schoolId,
          actorUserId: identity?.userId ?? null,
          action: 'APPROVE',
          entityType: 'SparkWallSelection',
          entityId: selection.id,
          after: {
            id: selection.id,
            classSectionId: group.classSectionId,
            weekStart: isoDateValue(group.weekStart),
            responseIds,
            autoFeatured: true,
          },
          source: 'spark-selection-fallback',
        });
      });
      createdCount += 1;
    }
    return { examinedGroupCount: groups.size, createdCount, skippedCount };
  }
}
