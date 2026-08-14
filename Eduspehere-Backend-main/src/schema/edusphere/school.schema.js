import { z } from 'zod';

export const listTenantUsersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(160).optional(),
    kind: z.enum(['PRINCIPAL', 'SCHOOL_ADMIN', 'TEACHER', 'STUDENT']).optional(),
    status: z.enum(['INVITED', 'ACTIVE', 'INACTIVE', 'LOCKED', 'ARCHIVED']).optional(),
  })
  .strict();

const baseInvitedUser = {
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(160),
};

const emptyProfile = z.object({}).strict().optional();
const teacherProfile = z
  .object({
    employeeNo: z.string().trim().min(1).max(60).optional(),
    title: z.string().trim().min(1).max(120).optional(),
  })
  .strict()
  .optional();
const studentProfile = z
  .object({
    admissionNo: z.string().trim().min(1).max(60).optional(),
    rollNo: z.string().trim().min(1).max(40).optional(),
    guardianName: z.string().trim().min(1).max(160).optional(),
    guardianPhone: z.string().trim().min(1).max(30).optional(),
  })
  .strict()
  .optional();

const tenantInvitedUserSchema = z.discriminatedUnion('kind', [
  z.object({ ...baseInvitedUser, kind: z.literal('SYSTEM_ADMIN'), profile: emptyProfile }).strict(),
  z.object({ ...baseInvitedUser, kind: z.literal('PRINCIPAL'), profile: emptyProfile }).strict(),
  z.object({ ...baseInvitedUser, kind: z.literal('SCHOOL_ADMIN'), profile: emptyProfile }).strict(),
  z.object({ ...baseInvitedUser, kind: z.literal('TEACHER'), profile: teacherProfile }).strict(),
  z.object({ ...baseInvitedUser, kind: z.literal('STUDENT'), profile: studentProfile }).strict(),
]);

export const inviteTenantUserSchema = z
  .object({
    user: tenantInvitedUserSchema,
  })
  .strict();

const bulkTeacherRowSchema = z
  .object({
    fullName: baseInvitedUser.fullName,
    email: baseInvitedUser.email,
    profile: teacherProfile,
  })
  .strict();

const bulkStudentRowSchema = z
  .object({
    fullName: baseInvitedUser.fullName,
    email: baseInvitedUser.email,
    profile: studentProfile,
  })
  .strict();

export const bulkInviteTenantUsersSchema = z
  .object({
    import: z.discriminatedUnion('kind', [
      z
        .object({
          kind: z.literal('TEACHER'),
          users: z.array(bulkTeacherRowSchema).min(1).max(250),
        })
        .strict(),
      z
        .object({
          kind: z.literal('STUDENT'),
          users: z.array(bulkStudentRowSchema).min(1).max(250),
        })
        .strict(),
    ]),
  })
  .strict();

const rosterStudentSchema = z
  .object({
    fullName: z.string().trim().min(2).max(160),
    admissionNo: z.string().trim().min(1).max(60).optional(),
    rollNo: z.string().trim().min(1).max(40).optional(),
    classSectionId: z.string().uuid(),
  })
  .strict();

export const importStudentsSchema = z
  .object({ students: z.array(rosterStudentSchema).min(1).max(500) })
  .strict();

export const issueStudentCredentialsSchema = z
  .object({ studentUserIds: z.array(z.string().uuid()).min(1).max(100) })
  .strict();

export const studentUserParamsSchema = z.object({ studentUserId: z.string().uuid() }).strict();

export const updateStaffStudentProfileSchema = z
  .object({
    profile: z
      .object({
        fullName: z.string().trim().min(2).max(160).optional(),
        admissionNo: z.string().trim().min(1).max(60).nullable().optional(),
        rollNo: z.string().trim().min(1).max(40).nullable().optional(),
        phone: z.string().trim().min(7).max(30).nullable().optional(),
        gender: z.enum(['FEMALE', 'MALE', 'OTHER', 'NOT_DISCLOSED']).nullable().optional(),
        dateOfBirth: z.coerce.date().max(new Date()).nullable().optional(),
        guardianName: z.string().trim().min(2).max(160).nullable().optional(),
        guardianPhone: z.string().trim().min(7).max(30).nullable().optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0, 'At least one profile field is required'),
  })
  .strict();

export const rotateStudentCredentialSchema = z
  .object({ reason: z.string().trim().min(5).max(240) })
  .strict();
