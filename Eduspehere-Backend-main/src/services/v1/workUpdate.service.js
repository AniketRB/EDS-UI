import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const actorIdentity = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
  permissions: actor?.permissions ?? [],
});

const assertTenantActor = (actor) => {
  const identity = actorIdentity(actor);
  if (!identity.userId || !identity.schoolId || identity.kind === 'SYSTEM_ADMIN') {
    throw new CustomError('A school tenant context is required', 403);
  }
  return identity;
};

const isSharedReader = (identity) =>
  ['PRINCIPAL', 'SCHOOL_ADMIN'].includes(identity.kind) &&
  identity.permissions.includes('work-updates:read-shared');

const pagination = ({ page, limit, total, count }) => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
  hasNext: (page - 1) * limit + count < total,
  hasPrevious: page > 1,
});

const safeSelect = {
  id: true,
  text: true,
  private: true,
  sharedWithAdmin: true,
  completed: true,
  createdAt: true,
  teacher: {
    select: {
      id: true,
      fullName: true,
      teacherProfile: { select: { employeeNo: true, title: true } },
    },
  },
};

const audit = (tx, { schoolId, actorUserId, action, entityId, before, after }) =>
  tx.auditLog.create({
    data: {
      schoolId,
      actorUserId,
      action,
      entityType: 'WorkUpdate',
      entityId,
      ...(before ? { before } : {}),
      ...(after ? { after } : {}),
      metadata: { source: 'teacher-work-updates' },
    },
  });

export class WorkUpdateService {
  static async list(query, actor) {
    const identity = assertTenantActor(actor);
    const adminView = isSharedReader(identity);
    if (!adminView && identity.kind !== 'TEACHER') {
      throw new CustomError('Work updates are unavailable for this role', 403);
    }
    if (adminView && query.completed !== undefined) {
      throw new CustomError('Administrator filters are limited to teacher name and date', 400);
    }
    if (!adminView && query.teacherName) {
      throw new CustomError('Teachers can view only their own work updates', 400);
    }

    const where = {
      teacher: { schoolId: identity.schoolId, kind: 'TEACHER' },
      ...(adminView
        ? {
            sharedWithAdmin: true,
            ...(query.teacherName
              ? {
                  teacher: {
                    schoolId: identity.schoolId,
                    kind: 'TEACHER',
                    fullName: { contains: query.teacherName, mode: 'insensitive' },
                  },
                }
              : {}),
          }
        : {
            teacherUserId: identity.userId,
            ...(query.completed !== undefined ? { completed: query.completed } : {}),
          }),
      ...((query.from || query.to) && {
        createdAt: {
          ...(query.from ? { gte: new Date(query.from) } : {}),
          ...(query.to ? { lte: new Date(query.to) } : {}),
        },
      }),
    };
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await prisma.$transaction([
      prisma.workUpdate.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: safeSelect,
      }),
      prisma.workUpdate.count({ where }),
    ]);

    return {
      visibility: adminView ? 'SHARED_ONLY' : 'OWN',
      items,
      pagination: pagination({
        page: query.page,
        limit: query.limit,
        total,
        count: items.length,
      }),
    };
  }

  static async create(input, actor) {
    const identity = assertTenantActor(actor);
    if (identity.kind !== 'TEACHER' || !identity.permissions.includes('work-updates:manage-own')) {
      throw new CustomError('Only authorized teachers may create work updates', 403);
    }
    return prisma.$transaction(async (tx) => {
      const teacher = await tx.user.findFirst({
        where: {
          id: identity.userId,
          schoolId: identity.schoolId,
          kind: 'TEACHER',
          status: 'ACTIVE',
        },
        select: { id: true },
      });
      if (!teacher) throw new CustomError('Teacher account is unavailable', 403);
      const created = await tx.workUpdate.create({
        data: {
          teacherUserId: teacher.id,
          text: input.text,
          private: !input.sharedWithAdmin,
          sharedWithAdmin: input.sharedWithAdmin,
          completed: input.completed,
        },
        select: safeSelect,
      });
      await audit(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'CREATE',
        entityId: created.id,
        after: {
          id: created.id,
          sharedWithAdmin: created.sharedWithAdmin,
          completed: created.completed,
        },
      });
      return created;
    });
  }

  static async update(workUpdateId, input, actor) {
    const identity = assertTenantActor(actor);
    if (identity.kind !== 'TEACHER' || !identity.permissions.includes('work-updates:manage-own')) {
      throw new CustomError('Only authorized teachers may update their work updates', 403);
    }
    return prisma.$transaction(async (tx) => {
      const existing = await tx.workUpdate.findFirst({
        where: {
          id: workUpdateId,
          teacherUserId: identity.userId,
          teacher: { schoolId: identity.schoolId, kind: 'TEACHER' },
        },
        select: safeSelect,
      });
      if (!existing) throw new CustomError('Work update not found', 404);
      const updated = await tx.workUpdate.update({
        where: { id: existing.id },
        data: {
          ...(input.text !== undefined ? { text: input.text } : {}),
          ...(input.completed !== undefined ? { completed: input.completed } : {}),
          ...(input.sharedWithAdmin !== undefined
            ? {
                sharedWithAdmin: input.sharedWithAdmin,
                private: !input.sharedWithAdmin,
              }
            : {}),
        },
        select: safeSelect,
      });
      await audit(tx, {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'UPDATE',
        entityId: updated.id,
        before: {
          id: existing.id,
          sharedWithAdmin: existing.sharedWithAdmin,
          completed: existing.completed,
        },
        after: {
          id: updated.id,
          sharedWithAdmin: updated.sharedWithAdmin,
          completed: updated.completed,
        },
      });
      return updated;
    });
  }
}
