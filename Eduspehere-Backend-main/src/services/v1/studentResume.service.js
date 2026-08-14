import PDFDocument from 'pdfkit';
import { prisma } from '@/config/app.config.js';
import { CustomError } from '@/services/core/CustomResponse.js';

const ELIGIBLE_GRADES = new Set([10, 12]);
const PAGE = Object.freeze({ width: 595.28, height: 841.89, margin: 48 });

const identityFor = (actor) => ({
  userId: actor?.id ?? actor?.userId,
  schoolId: actor?.schoolId,
  kind: actor?.kind ?? actor?.userType,
});

const text = (value, fallback = 'Not provided') => {
  const normalized = (Array.isArray(value) ? value.join(', ') : String(value ?? '')).trim();
  return normalized || fallback;
};

const dateLabel = (value) => {
  if (!value) return 'Not provided';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value));
};

const fileSafe = (value) =>
  text(value, 'student')
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 80) || 'student';

const resumeColor = (value) => (/^#[0-9a-fA-F]{6}$/.test(value ?? '') ? value : '#6D28D9');

const renderStudentResume = (resume, generatedAt = new Date()) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: PAGE.margin, right: PAGE.margin, bottom: PAGE.margin, left: PAGE.margin },
      bufferPages: true,
      compress: false,
      info: {
        Title: `${resume.profile.fullName} - EduSphere Student Resume`,
        Author: resume.school.name,
        Subject: 'Verified student profile export',
        Creator: 'EduSphere',
        CreationDate: generatedAt,
      },
    });
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));

    const primary = resumeColor(resume.school.primaryColor);
    const contentWidth = PAGE.width - PAGE.margin * 2;
    const ensureSpace = (height) => {
      if (doc.y + height > PAGE.height - PAGE.margin - 24) doc.addPage();
    };
    const section = (title, minimumContentHeight = 0) => {
      ensureSpace(48 + minimumContentHeight);
      doc.moveDown(0.7);
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor(primary)
        .text(title.toUpperCase(), { characterSpacing: 0.7 });
      doc
        .moveTo(PAGE.margin, doc.y + 4)
        .lineTo(PAGE.margin + contentWidth, doc.y + 4)
        .strokeColor('#DDD6FE')
        .stroke();
      doc.moveDown(0.7);
    };
    const detail = (label, value) => {
      ensureSpace(30);
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#4B5563').text(label, { continued: true });
      doc
        .font('Helvetica')
        .fillColor('#111827')
        .text(`  ${text(value)}`);
    };
    const bullet = (value) => {
      ensureSpace(38);
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .fillColor('#111827')
        .text(`-  ${text(value)}`, { indent: 8, paragraphGap: 4, lineGap: 2 });
    };

    doc.rect(0, 0, PAGE.width, 116).fill(primary);
    doc
      .font('Helvetica-Bold')
      .fontSize(24)
      .fillColor('#FFFFFF')
      .text(text(resume.profile.fullName), PAGE.margin, 38, { width: contentWidth });
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#EDE9FE')
      .text(
        `${text(resume.enrollment.classSection.displayName)}  |  ${text(resume.school.name)}`,
        PAGE.margin,
        76,
        { width: contentWidth },
      );
    doc.y = 132;

    section('Profile');
    detail(
      'Admission / roll',
      `${text(resume.profile.admissionNo)} / ${text(resume.profile.rollNo)}`,
    );
    detail('Date of birth', dateLabel(resume.profile.dateOfBirth));
    detail('Academic year', resume.enrollment.academicYear.name);
    detail('Email', resume.profile.email);
    detail('Phone', resume.profile.phone);
    detail('Aspiration', resume.profile.aspiration);
    detail('Interests', resume.profile.interests);

    section('Growth overview');
    detail('Current Growth Score', resume.growth.currentScore ?? 'Not yet calculated');
    detail('Current state', resume.growth.currentState);
    detail('Personal best', resume.growth.personalBestScore ?? 'Not yet calculated');

    section('Verified achievements');
    if (resume.achievements.length === 0) {
      bullet('No verified achievements have been added yet.');
    } else {
      for (const achievement of resume.achievements) {
        bullet(
          `${achievement.title} (${achievement.category}) - verified ${dateLabel(achievement.verifiedAt)}${achievement.description ? `. ${achievement.description}` : ''}`,
        );
      }
    }

    section('Milestones and Spark');
    detail('Current Spark streak', `${resume.spark.currentStreak} day(s)`);
    detail('Best Spark streak', `${resume.spark.bestStreak} day(s)`);
    detail('Spark responses', resume.spark.responseCount);
    detail('Gold milestone', resume.spark.goldBadgeEarned ? 'Earned' : 'Not yet earned');
    for (const badge of resume.badges) {
      bullet(`${badge.label} - earned ${dateLabel(badge.earnedAt)}`);
    }

    section('Activity summary', 36);
    detail('Quiz attempts', resume.activityCounts.quizAttempts);
    detail('Spark responses', resume.activityCounts.sparkResponses);
    detail('Approved Echo journey entries', resume.activityCounts.echoes);

    const pageCount = doc.bufferedPageRange().count;
    for (let index = 0; index < pageCount; index += 1) {
      doc.switchToPage(index);
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#6B7280')
        .text(
          `Verified EduSphere profile export  |  Generated ${dateLabel(generatedAt)}  |  Page ${index + 1} of ${pageCount}`,
          PAGE.margin,
          PAGE.height - PAGE.margin - 12,
          { width: contentWidth, align: 'center', lineBreak: false },
        );
    }
    doc.end();
  });

export class StudentResumeService {
  static async exportOwn(actor) {
    const identity = identityFor(actor);
    if (!identity.userId || !identity.schoolId || identity.kind !== 'STUDENT') {
      throw new CustomError('Student resume access is required', 403);
    }
    const student = await prisma.studentProfile.findFirst({
      where: {
        userId: identity.userId,
        schoolId: identity.schoolId,
        user: { status: 'ACTIVE', kind: 'STUDENT' },
      },
      select: {
        id: true,
        admissionNo: true,
        rollNo: true,
        dateOfBirth: true,
        aspiration: true,
        interests: true,
        currentGrowthScore: true,
        currentGrowthState: true,
        personalBestScore: true,
        user: {
          select: {
            fullName: true,
            email: true,
            phone: true,
            school: { select: { name: true, primaryColor: true } },
          },
        },
        enrollments: {
          where: { isCurrent: true },
          take: 1,
          select: {
            rollNo: true,
            academicYear: { select: { name: true } },
            classSection: {
              select: {
                displayName: true,
                gradeLevel: { select: { gradeNumber: true } },
              },
            },
          },
        },
        achievements: {
          where: { status: 'VERIFIED' },
          orderBy: [{ verifiedAt: 'desc' }, { id: 'desc' }],
          take: 100,
          select: {
            title: true,
            category: true,
            description: true,
            verifiedAt: true,
          },
        },
        sparkStreaks: {
          take: 1,
          select: {
            currentStreak: true,
            bestStreak: true,
            goldBadgeEarned: true,
          },
        },
        badges: {
          where: { visibility: { in: ['SCHOOL', 'PUBLIC'] } },
          orderBy: [{ earnedAt: 'desc' }, { id: 'desc' }],
          take: 100,
          select: { label: true, earnedAt: true },
        },
        _count: { select: { quizAttempts: true, sparkResponses: true, echoes: true } },
      },
    });
    if (!student) throw new CustomError('Student profile is unavailable', 403);
    const enrollment = student.enrollments[0];
    if (!enrollment || !ELIGIBLE_GRADES.has(enrollment.classSection.gradeLevel.gradeNumber)) {
      throw new CustomError(
        'Resume export is available only to current Class 10 and 12 students',
        403,
      );
    }
    const resume = {
      profile: {
        fullName: student.user.fullName,
        email: student.user.email,
        phone: student.user.phone,
        admissionNo: student.admissionNo,
        rollNo: enrollment.rollNo ?? student.rollNo,
        dateOfBirth: student.dateOfBirth,
        aspiration: student.aspiration,
        interests: student.interests,
      },
      school: student.user.school,
      enrollment,
      growth: {
        currentScore: student.currentGrowthScore,
        currentState: student.currentGrowthState,
        personalBestScore: student.personalBestScore,
      },
      spark: {
        ...(student.sparkStreaks[0] ?? {
          currentStreak: 0,
          bestStreak: 0,
          goldBadgeEarned: false,
        }),
        responseCount: student._count.sparkResponses,
      },
      activityCounts: {
        quizAttempts: student._count.quizAttempts,
        sparkResponses: student._count.sparkResponses,
        echoes: student._count.echoes,
      },
      achievements: student.achievements,
      badges: student.badges,
    };
    const generatedAt = new Date();
    const buffer = await renderStudentResume(resume, generatedAt);
    await prisma.auditLog.create({
      data: {
        schoolId: identity.schoolId,
        actorUserId: identity.userId,
        action: 'EXPORT',
        entityType: 'StudentResume',
        entityId: student.id,
        after: {
          gradeNumber: enrollment.classSection.gradeLevel.gradeNumber,
          verifiedAchievementCount: student.achievements.length,
          badgeCount: student.badges.length,
          generatedAt,
        },
        metadata: { source: 'own-student-resume' },
      },
    });
    return {
      buffer,
      fileName: `${fileSafe(student.user.fullName)}-edusphere-resume.pdf`,
    };
  }
}

export { renderStudentResume };
