import crypto from 'node:crypto';
import { prisma } from '@/config/app.config.js';
import { normalizeUsername } from '@/domain/identity/studentCredentials.js';
import { CustomError } from '@/services/core/CustomResponse.js';
import { EMAIL_TYPES, QUEUE_KEYS } from '@/utils/constants/app.constant.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const TOKEN_LIFETIME_MS = 60 * 60 * 1000;
const STUDENT_APP_URL = process.env.EDUSPHERE_STUDENT_DASHBOARD_URL || 'http://localhost:5174';

const digest = (value) => crypto.createHash('sha256').update(value).digest('hex');
const makeToken = () => crypto.randomBytes(32).toString('base64url');
const normalizeEmail = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLowerCase();

const maskEmail = (email) => {
  if (!email) return null;
  const [local, domain] = email.split('@');
  return `${local.slice(0, 1)}${'*'.repeat(Math.max(3, local.length - 1))}@${domain}`;
};

export const queueStudentRecoveryEmail = async ({ type, payload, jobId }) => {
  const { emailQueue } = await import('@/config/queue.config.js');
  await emailQueue.add(QUEUE_KEYS.EMAIL, { type, payload }, { jobId });
  return { state: 'QUEUED' };
};

const publicStatus = (user) => ({
  configured: Boolean(user?.email && user?.emailVerifiedAt),
  maskedEmail: user?.emailVerifiedAt ? maskEmail(user.email) : null,
  verifiedAt: user?.emailVerifiedAt ?? null,
});

export class StudentRecoveryService {
  static async getStatus(userId) {
    const user = await prisma.user.findFirst({
      where: { id: userId, kind: 'STUDENT' },
      select: { email: true, emailVerifiedAt: true },
    });
    if (!user) throw new CustomError('Student account not found', 404);
    return publicStatus(user);
  }

  static async requestEmail(userId, rawEmail, delivery = queueStudentRecoveryEmail) {
    const email = normalizeEmail(rawEmail);
    const existing = await prisma.user.findFirst({
      where: { normalizedEmail: email, id: { not: userId } },
      select: { id: true },
    });
    if (existing) throw new CustomError('This email is already used by another account', 409);
    const user = await prisma.user.findFirst({
      where: { id: userId, kind: 'STUDENT' },
      select: { id: true, fullName: true },
    });
    if (!user) throw new CustomError('Student account not found', 404);

    const token = makeToken();
    const record = await prisma.$transaction(async (tx) => {
      await tx.recoveryEmailVerificationToken.deleteMany({ where: { userId } });
      return tx.recoveryEmailVerificationToken.create({
        data: {
          userId,
          email,
          tokenHash: digest(token),
          expiresAt: new Date(Date.now() + TOKEN_LIFETIME_MS),
        },
        select: { id: true },
      });
    });
    const verificationUrl = `${STUDENT_APP_URL.replace(/\/$/, '')}/verify-recovery-email?token=${encodeURIComponent(token)}`;
    await delivery({
      type: EMAIL_TYPES.RECOVERY_EMAIL_VERIFICATION,
      payload: { email, fullName: user.fullName, verificationUrl },
      jobId: `student-recovery-email-${record.id}`,
    });
    return { state: 'VERIFICATION_SENT', maskedEmail: maskEmail(email) };
  }

  static async verifyEmail(rawToken) {
    const tokenHash = digest(rawToken);
    try {
      return await prisma.$transaction(async (tx) => {
        const record = await tx.recoveryEmailVerificationToken.findUnique({
          where: { tokenHash },
          include: { user: { select: { id: true, kind: true } } },
        });
        if (
          !record ||
          record.user.kind !== 'STUDENT' ||
          record.usedAt ||
          record.expiresAt <= new Date()
        ) {
          throw new CustomError('Verification link is invalid or expired', 400);
        }
        const now = new Date();
        await tx.user.update({
          where: { id: record.userId },
          data: { email: record.email, normalizedEmail: record.email, emailVerifiedAt: now },
        });
        await tx.recoveryEmailVerificationToken.update({
          where: { id: record.id },
          data: { usedAt: now },
        });
        return { verified: true };
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        throw new CustomError('This email is already used by another account', 409);
      }
      throw error;
    }
  }

  static async requestPasswordReset(rawUsername, delivery = queueStudentRecoveryEmail) {
    const username = normalizeUsername(rawUsername);
    const user = await prisma.user.findUnique({
      where: { normalizedUsername: username },
      select: {
        id: true,
        fullName: true,
        email: true,
        emailVerifiedAt: true,
        kind: true,
        status: true,
      },
    });
    const eligible =
      user?.kind === 'STUDENT' &&
      user.email &&
      user.emailVerifiedAt &&
      ['ACTIVE', 'INVITED'].includes(user.status);
    if (!eligible) return { accepted: true };

    const token = makeToken();
    const record = await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      return tx.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash: digest(token),
          expiresAt: new Date(Date.now() + TOKEN_LIFETIME_MS),
        },
        select: { id: true },
      });
    });
    const resetUrl = `${STUDENT_APP_URL.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
    try {
      await delivery({
        type: EMAIL_TYPES.RESET_PASSWORD,
        payload: { email: user.email, fullName: user.fullName, resetUrl },
        jobId: `student-password-reset-${record.id}`,
      });
    } catch {
      // The public response deliberately remains indistinguishable.
    }
    return { accepted: true };
  }

  static async resetPassword(rawToken, newPassword) {
    const tokenHash = digest(rawToken);
    return prisma.$transaction(async (tx) => {
      const record = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
        include: { user: { select: { id: true, schoolId: true, kind: true } } },
      });
      if (
        !record ||
        record.user.kind !== 'STUDENT' ||
        record.usedAt ||
        record.expiresAt <= new Date()
      ) {
        throw new CustomError('Reset link is invalid or expired', 400);
      }
      const now = new Date();
      await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash: hashPassword(newPassword),
          mustChangePassword: false,
          status: 'ACTIVE',
        },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: now },
      });
      await tx.userSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.auditLog.create({
        data: {
          schoolId: record.user.schoolId,
          actorUserId: record.userId,
          action: 'UPDATE',
          entityType: 'StudentCredential',
          entityId: record.userId,
          metadata: { source: 'verified-email-password-recovery', sessionsRevoked: true },
        },
      });
      return { passwordReset: true };
    });
  }
}
