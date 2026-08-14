import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import v1Routes from '@/routes/v1/index.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', v1Routes);

const password = 'Achievement-Workflow7!';
const sensitiveTitle = `Private robotics evidence ${crypto.randomUUID()}`;
const sensitiveDescription = `Evidence detail ${crypto.randomUUID()}`;
let studentEvidenceAssetId;
let classTeacherEvidenceAssetId;
let subjectTeacherEvidenceAssetId;
let teacherBEvidenceAssetId;
let schoolA;
let schoolB;
let principalA;
let classTeacherA;
let secondClassTeacherA;
let subjectTeacherA;
let teacherB;
let studentA;
let principalAgent;
let classTeacherAgent;
let secondClassTeacherAgent;
let subjectTeacherAgent;
let teacherBAgent;
let studentAgent;
let classSection;
let growthCycle;
let primaryAchievement;
let teacherAchievement;
let achievementCategory;

const roleSlug = (kind) =>
  ({ PRINCIPAL: 'principal', TEACHER: 'teacher', STUDENT: 'student' })[kind];

const createUser = async ({ schoolId, kind, label }) => {
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug(kind) } },
  });
  assert.ok(role);
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@achievement.edusphere.local`;
  return prisma.user.create({
    data: {
      schoolId,
      kind,
      fullName: label,
      email,
      normalizedEmail: email,
      passwordHash: hashPassword(password),
      status: 'ACTIVE',
      roles: { create: { roleId: role.id } },
      ...(kind === 'PRINCIPAL'
        ? { adminProfile: { create: { schoolId, kind } } }
        : kind === 'TEACHER'
          ? { teacherProfile: { create: { schoolId } } }
          : { studentProfile: { create: { schoolId } } }),
    },
    include: { adminProfile: true, teacherProfile: true, studentProfile: true },
  });
};

const createEvidenceAsset = async (user) => {
  const checksum = crypto.randomBytes(32).toString('hex');
  const asset = await prisma.mediaAsset.create({
    data: {
      schoolId: user.schoolId,
      checksum,
      url: `https://media.edusphere.local/${checksum}.pdf`,
      kind: 'DOCUMENT',
      originalName: 'evidence.pdf',
      mimeType: 'application/pdf',
      byteSize: 128,
    },
  });
  await prisma.mediaLibraryItem.create({
    data: {
      schoolId: user.schoolId,
      userId: user.id,
      assetId: asset.id,
      label: 'evidence.pdf',
    },
  });
  return asset.id;
};

const login = async (user) => {
  const agent = request.agent(app);
  const response = await agent.post('/api/v1/auth/login').send({
    email: user.email,
    password,
    schoolId: user.schoolId,
  });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return agent;
};

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  const platformAdmin = await prisma.user.findFirst({
    where: { kind: 'SYSTEM_ADMIN', schoolId: null },
  });
  assert.ok(platformAdmin);
  const suffix = `${Date.now()} ${crypto.randomUUID().slice(0, 8)}`;
  schoolA = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Achievement School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Achievement School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  achievementCategory = await prisma.achievementCategory.create({
    data: {
      schoolId: schoolA.id,
      name: 'Competition',
      slug: `competition-${crypto.randomUUID().slice(0, 8)}`,
      minPoints: 5,
      maxPoints: 20,
      growthWeight: 25,
    },
  });

  [principalA, classTeacherA, secondClassTeacherA, subjectTeacherA, teacherB, studentA] =
    await Promise.all([
      createUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'Achievement Principal A' }),
      createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Achievement Class Teacher A' }),
      createUser({
        schoolId: schoolA.id,
        kind: 'TEACHER',
        label: 'Achievement Second Class Teacher A',
      }),
      createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Achievement Subject Teacher A' }),
      createUser({ schoolId: schoolB.id, kind: 'TEACHER', label: 'Achievement Teacher B' }),
      createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Achievement Student A' }),
    ]);
  [
    studentEvidenceAssetId,
    classTeacherEvidenceAssetId,
    subjectTeacherEvidenceAssetId,
    teacherBEvidenceAssetId,
  ] = await Promise.all([
    createEvidenceAsset(studentA),
    createEvidenceAsset(classTeacherA),
    createEvidenceAsset(subjectTeacherA),
    createEvidenceAsset(teacherB),
  ]);
  [
    principalAgent,
    classTeacherAgent,
    secondClassTeacherAgent,
    subjectTeacherAgent,
    teacherBAgent,
    studentAgent,
  ] = await Promise.all([
    login(principalA),
    login(classTeacherA),
    login(secondClassTeacherA),
    login(subjectTeacherA),
    login(teacherB),
    login(studentA),
  ]);

  const academicYear = await prisma.academicYear.create({
    data: {
      schoolId: schoolA.id,
      name: `Achievement Year ${suffix}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: { schoolId: schoolA.id, name: `Achievement Grade ${suffix}`, gradeNumber: 9 },
  });
  const section = await prisma.section.create({
    data: { schoolId: schoolA.id, name: `Ach Section ${crypto.randomUUID().slice(0, 8)}` },
  });
  classSection = await prisma.classSection.create({
    data: {
      schoolId: schoolA.id,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: 'Achievement Grade 9 A',
    },
  });
  await prisma.studentEnrollment.create({
    data: {
      studentId: studentA.studentProfile.id,
      academicYearId: academicYear.id,
      classSectionId: classSection.id,
      rollNo: 'ACH-09',
      isCurrent: true,
    },
  });
  await prisma.teacherAssignment.createMany({
    data: [
      {
        teacherId: classTeacherA.teacherProfile.id,
        classSectionId: classSection.id,
        role: 'CLASS_TEACHER',
        isPrimary: true,
      },
      {
        teacherId: secondClassTeacherA.teacherProfile.id,
        classSectionId: classSection.id,
        role: 'CLASS_TEACHER',
      },
      {
        teacherId: subjectTeacherA.teacherProfile.id,
        classSectionId: classSection.id,
        role: 'SUBJECT_TEACHER',
      },
    ],
  });
  const today = new Date();
  const todayUtc = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );
  const cycleStartsOn = new Date(todayUtc);
  cycleStartsOn.setUTCDate(cycleStartsOn.getUTCDate() - 7);
  const cycleEndsOn = new Date(todayUtc);
  cycleEndsOn.setUTCDate(cycleEndsOn.getUTCDate() + 7);
  growthCycle = await prisma.growthCycle.create({
    data: {
      schoolId: schoolA.id,
      academicYearId: academicYear.id,
      cycleNumber: 1,
      startsOn: cycleStartsOn,
      endsOn: cycleEndsOn,
      status: 'OPEN',
    },
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('student and Class Teacher submit evidence with retry and ownership safeguards', async () => {
  await request(app).post('/api/v1/school/achievements').expect(401);
  await studentAgent
    .post('/api/v1/school/achievements')
    .send({
      achievement: {
        title: sensitiveTitle,
        categoryId: achievementCategory.id,
        evidenceAssetId: studentEvidenceAssetId,
      },
    })
    .expect(400);
  await studentAgent
    .post('/api/v1/school/achievements')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      achievement: {
        studentUserId: studentA.id,
        title: sensitiveTitle,
        categoryId: achievementCategory.id,
        evidenceAssetId: studentEvidenceAssetId,
      },
    })
    .expect(400);

  const idempotencyKey = crypto.randomUUID();
  const payload = {
    achievement: {
      title: sensitiveTitle,
      categoryId: achievementCategory.id,
      description: sensitiveDescription,
      evidenceAssetId: studentEvidenceAssetId,
    },
  };
  const created = await studentAgent
    .post('/api/v1/school/achievements')
    .set('Idempotency-Key', idempotencyKey)
    .send(payload)
    .expect(201);
  primaryAchievement = created.body.data.achievement;
  assert.equal(primaryAchievement.displayStatus, 'UNDER_REVIEW');
  assert.equal('status' in primaryAchievement, false);
  assert.equal('verifiedBy' in primaryAchievement, false);
  assert.equal('secondApprover' in primaryAchievement, false);
  assert.equal(created.body.data.idempotentReplay, false);

  const replay = await studentAgent
    .post('/api/v1/school/achievements')
    .set('Idempotency-Key', idempotencyKey)
    .send(payload)
    .expect(201);
  assert.equal(replay.body.data.achievement.id, primaryAchievement.id);
  assert.equal(replay.body.data.idempotentReplay, true);
  await studentAgent
    .post('/api/v1/school/achievements')
    .set('Idempotency-Key', idempotencyKey)
    .send({
      achievement: {
        ...payload.achievement,
        title: 'A conflicting submission cannot reuse the retry key',
      },
    })
    .expect(409);
  assert.equal(await prisma.achievement.count({ where: { idempotencyKey } }), 1);
  assert.equal(
    await prisma.badgeAward.count({
      where: { studentId: studentA.studentProfile.id, type: 'FIRST_ACHIEVEMENT_UPLOADED' },
    }),
    1,
  );

  await subjectTeacherAgent
    .post('/api/v1/school/achievements')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      achievement: {
        studentUserId: studentA.id,
        title: 'Subject teacher must not log this achievement',
        categoryId: achievementCategory.id,
        evidenceAssetId: subjectTeacherEvidenceAssetId,
      },
    })
    .expect(403);
  await teacherBAgent
    .post('/api/v1/school/achievements')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      achievement: {
        studentUserId: studentA.id,
        title: 'Cross-tenant achievement',
        categoryId: achievementCategory.id,
        evidenceAssetId: teacherBEvidenceAssetId,
      },
    })
    .expect(404);

  teacherAchievement = (
    await classTeacherAgent
      .post('/api/v1/school/achievements')
      .set('Idempotency-Key', crypto.randomUUID())
      .send({
        achievement: {
          studentUserId: studentA.id,
          title: 'District debate finalist',
          categoryId: achievementCategory.id,
          evidenceAssetId: classTeacherEvidenceAssetId,
        },
      })
      .expect(201)
  ).body.data.achievement;
  assert.equal(teacherAchievement.submittedBy.kind, 'TEACHER');

  const mine = await studentAgent.get('/api/v1/school/achievements/mine').expect(200);
  assert.equal(mine.body.data.pagination.total, 2);
  assert.equal(
    mine.body.data.items.every((item) => !('student' in item)),
    true,
  );
});

test('only current Class Teachers review initial submissions and terminal actions are permanent', async () => {
  await subjectTeacherAgent.get('/api/v1/school/achievements/verification').expect(403);
  const queue = await classTeacherAgent.get('/api/v1/school/achievements/verification').expect(200);
  assert.equal(
    queue.body.data.items.some((item) => item.id === primaryAchievement.id),
    true,
  );
  await teacherBAgent
    .patch(`/api/v1/school/achievements/${primaryAchievement.id}/review`)
    .send({ review: { action: 'APPROVE', awardedPoints: 12 } })
    .expect(404);
  await subjectTeacherAgent
    .patch(`/api/v1/school/achievements/${primaryAchievement.id}/review`)
    .send({ review: { action: 'APPROVE', awardedPoints: 12 } })
    .expect(403);

  const approved = await classTeacherAgent
    .patch(`/api/v1/school/achievements/${primaryAchievement.id}/review`)
    .send({ review: { action: 'APPROVE', awardedPoints: 12 } })
    .expect(200);
  assert.equal(approved.body.data.achievement.status, 'VERIFIED');
  assert.equal(approved.body.data.idempotentReplay, false);
  const replay = await classTeacherAgent
    .patch(`/api/v1/school/achievements/${primaryAchievement.id}/review`)
    .send({ review: { action: 'APPROVE' } })
    .expect(200);
  assert.equal(replay.body.data.idempotentReplay, true);
  await classTeacherAgent
    .patch(`/api/v1/school/achievements/${primaryAchievement.id}/review`)
    .send({ review: { action: 'DECLINE', reason: 'DUPLICATE' } })
    .expect(409);
  assert.equal(
    await prisma.activityEvent.count({
      where: { sourceType: 'ACHIEVEMENT', sourceId: primaryAchievement.id },
    }),
    1,
  );

  const declined = await classTeacherAgent
    .patch(`/api/v1/school/achievements/${teacherAchievement.id}/review`)
    .send({ review: { action: 'DECLINE', reason: 'INSUFFICIENT_EVIDENCE' } })
    .expect(200);
  assert.equal(declined.body.data.achievement.status, 'DECLINED');
  const mine = await studentAgent
    .get('/api/v1/school/achievements/mine')
    .query({ status: 'ALL' })
    .expect(200);
  assert.equal(
    mine.body.data.items.find((item) => item.id === teacherAchievement.id).displayStatus,
    'NOT_VERIFIED',
  );
  assert.equal(JSON.stringify(mine.body).includes('INSUFFICIENT_EVIDENCE'), false);
  await studentAgent.delete(`/api/v1/school/achievements/${primaryAchievement.id}`).expect(404);
});

test('fifth consecutive verification requires an independent co-sign and creates one anomaly', async () => {
  for (let index = 0; index < 3; index += 1) {
    await prisma.achievement.create({
      data: {
        studentId: studentA.studentProfile.id,
        classSectionId: classSection.id,
        submittedByUserId: classTeacherA.id,
        loggedByTeacherId: classTeacherA.teacherProfile.id,
        verifiedByTeacherId: classTeacherA.teacherProfile.id,
        idempotencyKey: crypto.randomUUID(),
        requestHash: crypto.randomBytes(32).toString('hex'),
        title: `Verified seed ${index}`,
        category: 'Competition',
        evidenceUrl: `https://evidence.edusphere.local/seed-${crypto.randomUUID()}.pdf`,
        status: 'VERIFIED',
        verifiedAt: new Date(Date.now() + index + 1),
      },
    });
  }
  const candidate = (
    await studentAgent
      .post('/api/v1/school/achievements')
      .set('Idempotency-Key', crypto.randomUUID())
      .send({
        achievement: {
          title: 'Fifth consecutive verification candidate',
          categoryId: achievementCategory.id,
          evidenceAssetId: studentEvidenceAssetId,
        },
      })
      .expect(201)
  ).body.data.achievement;
  const firstReview = await classTeacherAgent
    .patch(`/api/v1/school/achievements/${candidate.id}/review`)
    .send({ review: { action: 'APPROVE', awardedPoints: 15 } })
    .expect(200);
  assert.equal(firstReview.body.data.achievement.status, 'NEEDS_SECOND_APPROVAL');
  assert.equal(
    await prisma.activityEvent.count({
      where: { sourceType: 'ACHIEVEMENT', sourceId: candidate.id },
    }),
    0,
  );
  assert.equal(
    await prisma.anomalyFlag.count({
      where: {
        cycleId: growthCycle.id,
        type: 'ACHIEVEMENT_CONSECUTIVE_VERIFIER',
        subjectId: studentA.studentProfile.id,
      },
    }),
    1,
  );
  const adminQueue = await principalAgent
    .get('/api/v1/school/achievements/verification')
    .query({ status: 'ALL' })
    .expect(200);
  assert.equal(adminQueue.body.data.effectiveStatus, 'NEEDS_SECOND_APPROVAL');
  assert.equal(
    adminQueue.body.data.items.some((item) => item.id === candidate.id),
    true,
  );
  await classTeacherAgent
    .patch(`/api/v1/school/achievements/${candidate.id}/review`)
    .send({ review: { action: 'APPROVE' } })
    .expect(403);

  const coSigned = await secondClassTeacherAgent
    .patch(`/api/v1/school/achievements/${candidate.id}/review`)
    .send({ review: { action: 'APPROVE' } })
    .expect(200);
  assert.equal(coSigned.body.data.achievement.status, 'VERIFIED');
  assert.equal(coSigned.body.data.achievement.secondApprover.id, secondClassTeacherA.id);
  assert.equal(
    await prisma.activityEvent.count({
      where: { sourceType: 'ACHIEVEMENT', sourceId: candidate.id },
    }),
    1,
  );

  const adminCandidate = (
    await studentAgent
      .post('/api/v1/school/achievements')
      .set('Idempotency-Key', crypto.randomUUID())
      .send({
        achievement: {
          title: 'Administrator co-sign candidate',
          categoryId: achievementCategory.id,
          evidenceAssetId: studentEvidenceAssetId,
        },
      })
      .expect(201)
  ).body.data.achievement;
  await classTeacherAgent
    .patch(`/api/v1/school/achievements/${adminCandidate.id}/review`)
    .send({ review: { action: 'APPROVE', awardedPoints: 10 } })
    .expect(200);
  const adminApproval = await principalAgent
    .patch(`/api/v1/school/achievements/${adminCandidate.id}/review`)
    .send({ review: { action: 'APPROVE' } })
    .expect(200);
  assert.equal(adminApproval.body.data.achievement.secondApprover.id, principalA.id);
  const adminReplay = await principalAgent
    .patch(`/api/v1/school/achievements/${adminCandidate.id}/review`)
    .send({ review: { action: 'APPROVE' } })
    .expect(200);
  assert.equal(adminReplay.body.data.idempotentReplay, true);
});

test('achievement audits and administrator alerts omit evidence content', async () => {
  const audits = await prisma.auditLog.findMany({
    where: { schoolId: schoolA.id, entityType: 'Achievement' },
  });
  const notifications = await prisma.notification.findMany({
    where: {
      schoolId: schoolA.id,
      sourceType: {
        in: ['ACHIEVEMENT_SUBMITTED', 'ACHIEVEMENT_REVIEW', 'ACHIEVEMENT_SECOND_APPROVAL'],
      },
    },
  });
  const serialized = JSON.stringify({ audits, notifications });
  assert.equal(serialized.includes(sensitiveTitle), false);
  assert.equal(serialized.includes(sensitiveDescription), false);
  assert.equal(serialized.includes(studentEvidenceAssetId), false);
  assert.equal(
    await prisma.notification.count({
      where: { schoolId: schoolA.id, sourceType: 'ACHIEVEMENT_SECOND_APPROVAL' },
    }),
    2,
  );
});
