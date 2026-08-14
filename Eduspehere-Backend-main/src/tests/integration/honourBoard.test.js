import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import cookieParser from 'cookie-parser';
import express from 'express';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import v1Routes from '@/routes/v1/index.js';
import { OnboardingService } from '@/services/v1/onboarding.service.js';
import { VERIFIED_ACHIEVEMENT_HOUSE_POINTS } from '@/services/v1/housePointAward.service.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', v1Routes);

const password = 'Honour-Board7!';
let schoolA;
let schoolB;
let principalA;
let schoolAdminA;
let teacherA;
let studentA;
let studentA2;
let schoolAdminB;
let studentB;
let principalAgent;
let schoolAdminAgent;
let teacherAgent;
let studentAgent;
let schoolAdminBAgent;
let classSectionA;
let cycleA;
let phoenixA;
let achievementCategoryA;
let achievementEvidenceAssetId;

const roleSlug = (kind) =>
  ({
    PRINCIPAL: 'principal',
    SCHOOL_ADMIN: 'school-admin',
    TEACHER: 'teacher',
    STUDENT: 'student',
  })[kind];

const createUser = async ({ schoolId, kind, label }) => {
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug(kind) } },
  });
  assert.ok(role);
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@honour.edusphere.local`;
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
      ...(['PRINCIPAL', 'SCHOOL_ADMIN'].includes(kind)
        ? { adminProfile: { create: { schoolId, kind } } }
        : kind === 'TEACHER'
          ? { teacherProfile: { create: { schoolId } } }
          : {
              studentProfile: {
                create: { schoolId, admissionNo: `HB-${crypto.randomUUID()}` },
              },
            }),
    },
    include: { teacherProfile: true, studentProfile: true },
  });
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

const createAcademicContext = async (schoolId, label) => {
  const academicYear = await prisma.academicYear.create({
    data: {
      schoolId,
      name: `${label} Year ${crypto.randomUUID().slice(0, 8)}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: {
      schoolId,
      name: `${label} Grade ${crypto.randomUUID().slice(0, 8)}`,
      gradeNumber: 9,
    },
  });
  const section = await prisma.section.create({
    data: { schoolId, name: `${label} ${crypto.randomUUID().slice(0, 8)}` },
  });
  const classSection = await prisma.classSection.create({
    data: {
      schoolId,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: `${label} Grade 9 A`,
    },
  });
  const cycle = await prisma.growthCycle.create({
    data: {
      schoolId,
      academicYearId: academicYear.id,
      cycleNumber: 1,
      startsOn: new Date('2026-07-01T00:00:00.000Z'),
      endsOn: new Date('2026-07-15T00:00:00.000Z'),
      status: 'OPEN',
      lastRecalculatedAt: new Date(),
    },
  });
  return { academicYear, classSection, cycle };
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
      { school: { name: `Honour School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Honour School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  await prisma.featureFlag.updateMany({
    where: {
      schoolId: schoolA.id,
      key: { in: ['houseCup.enabled', 'schoolWall.enabled'] },
    },
    data: { enabled: true },
  });

  [principalA, schoolAdminA, teacherA, studentA, studentA2, schoolAdminB, studentB] =
    await Promise.all([
      createUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'Honour Principal A' }),
      createUser({ schoolId: schoolA.id, kind: 'SCHOOL_ADMIN', label: 'Honour Admin A' }),
      createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Honour Teacher A' }),
      createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Honour Leader A' }),
      createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Honour Leader A Two' }),
      createUser({ schoolId: schoolB.id, kind: 'SCHOOL_ADMIN', label: 'Honour Admin B' }),
      createUser({ schoolId: schoolB.id, kind: 'STUDENT', label: 'Never Leak Student B' }),
    ]);
  achievementCategoryA = await prisma.achievementCategory.findFirst({
    where: { schoolId: schoolA.id, isActive: true },
    orderBy: { sortOrder: 'asc' },
  });
  const checksum = crypto.randomBytes(32).toString('hex');
  const evidence = await prisma.mediaAsset.create({
    data: {
      schoolId: schoolA.id,
      checksum,
      url: `https://media.edusphere.local/${checksum}.pdf`,
      kind: 'DOCUMENT',
      originalName: 'service-project.pdf',
      mimeType: 'application/pdf',
      byteSize: 128,
    },
  });
  await prisma.mediaLibraryItem.create({
    data: {
      schoolId: schoolA.id,
      userId: studentA.id,
      assetId: evidence.id,
      label: 'service-project.pdf',
    },
  });
  achievementEvidenceAssetId = evidence.id;
  [principalAgent, schoolAdminAgent, teacherAgent, studentAgent, schoolAdminBAgent] =
    await Promise.all([
      login(principalA),
      login(schoolAdminA),
      login(teacherA),
      login(studentA),
      login(schoolAdminB),
    ]);

  const contextA = await createAcademicContext(schoolA.id, 'Honour A');
  const contextB = await createAcademicContext(schoolB.id, 'Honour B');
  classSectionA = contextA.classSection;
  cycleA = contextA.cycle;
  await prisma.studentEnrollment.createMany({
    data: [
      {
        studentId: studentA.studentProfile.id,
        academicYearId: contextA.academicYear.id,
        classSectionId: classSectionA.id,
        rollNo: 'HB-A-01',
        isCurrent: true,
      },
      {
        studentId: studentA2.studentProfile.id,
        academicYearId: contextA.academicYear.id,
        classSectionId: classSectionA.id,
        rollNo: 'HB-A-02',
        isCurrent: true,
      },
      {
        studentId: studentB.studentProfile.id,
        academicYearId: contextB.academicYear.id,
        classSectionId: contextB.classSection.id,
        rollNo: 'HB-B-01',
        isCurrent: true,
      },
    ],
  });
  await prisma.teacherAssignment.create({
    data: {
      teacherId: teacherA.teacherProfile.id,
      classSectionId: classSectionA.id,
      role: 'CLASS_TEACHER',
      isPrimary: true,
    },
  });
  await prisma.growthScoreSnapshot.createMany({
    data: [
      {
        studentId: studentA.studentProfile.id,
        cycleId: cycleA.id,
        overallScore: 4.8,
        direction: 'UP',
      },
      {
        studentId: studentA2.studentProfile.id,
        cycleId: cycleA.id,
        overallScore: 4.4,
        direction: 'STEADY',
      },
      {
        studentId: studentB.studentProfile.id,
        cycleId: contextB.cycle.id,
        overallScore: 5,
        direction: 'UP',
      },
    ],
  });
  phoenixA = await prisma.house.findUnique({
    where: { schoolId_name: { schoolId: schoolA.id, name: 'Phoenix' } },
  });
  assert.ok(phoenixA);
  await prisma.studentHouseMembership.create({
    data: {
      studentId: studentA.studentProfile.id,
      houseId: phoenixA.id,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
    },
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('verified achievement records student points and one separate culture-only House award', async () => {
  const achievement = (
    await studentAgent
      .post('/api/v1/school/achievements')
      .set('Idempotency-Key', crypto.randomUUID())
      .send({
        achievement: {
          title: 'Regional service project',
          categoryId: achievementCategoryA.id,
          evidenceAssetId: achievementEvidenceAssetId,
        },
      })
      .expect(201)
  ).body.data.achievement;
  assert.equal(
    await prisma.housePointEntry.count({
      where: { schoolId: schoolA.id, sourceType: 'ACHIEVEMENT', sourceId: achievement.id },
    }),
    0,
  );

  const approved = await teacherAgent
    .patch(`/api/v1/school/achievements/${achievement.id}/review`)
    .send({ review: { action: 'APPROVE', awardedPoints: 12 } })
    .expect(200);
  assert.equal(approved.body.data.achievement.status, 'VERIFIED');
  const award = await prisma.housePointEntry.findUnique({
    where: {
      schoolId_sourceType_sourceId: {
        schoolId: schoolA.id,
        sourceType: 'ACHIEVEMENT',
        sourceId: achievement.id,
      },
    },
  });
  assert.equal(award.houseId, phoenixA.id);
  assert.equal(award.points, VERIFIED_ACHIEVEMENT_HOUSE_POINTS);
  assert.equal(award.reason, 'Verified achievement culture award');
  assert.equal(
    await prisma.activityEvent.count({
      where: { sourceType: 'ACHIEVEMENT', sourceId: achievement.id },
    }),
    1,
  );
  assert.equal(
    await prisma.activityEvent.count({
      where: { sourceType: { in: ['HOUSE', 'HOUSE_POINT', 'HOUSE_CUP'] } },
    }),
    0,
  );

  const replay = await teacherAgent
    .patch(`/api/v1/school/achievements/${achievement.id}/review`)
    .send({ review: { action: 'APPROVE' } })
    .expect(200);
  assert.equal(replay.body.data.idempotentReplay, true);
  assert.equal(
    await prisma.housePointEntry.count({
      where: { schoolId: schoolA.id, sourceType: 'ACHIEVEMENT', sourceId: achievement.id },
    }),
    1,
  );
  assert.equal(
    (await prisma.house.findUnique({ where: { id: phoenixA.id } })).points,
    VERIFIED_ACHIEVEMENT_HOUSE_POINTS,
  );
});

test('Honour Board is feature-, role-, permission-, and tenant-gated', async () => {
  await request(app).get('/api/v1/school/honour-board').expect(401);
  await teacherAgent.get('/api/v1/school/honour-board').expect(403);
  await studentAgent.get('/api/v1/school/honour-board').expect(403);
  await schoolAdminBAgent.get('/api/v1/school/honour-board').expect(404);

  const board = await principalAgent.get('/api/v1/school/honour-board').expect(200);
  assert.equal(board.body.data.cultureOnly, true);
  assert.equal(board.body.data.growthImpact, 'NONE');
  assert.equal(board.body.data.houses.length, 4);
  assert.equal(
    board.body.data.houses.every((house) => house.growthImpact === 'NONE'),
    true,
  );
  assert.equal(board.body.data.topGrowthLeaders.cycle.id, cycleA.id);
  assert.deepEqual(
    board.body.data.topGrowthLeaders.leaders.map(({ fullName }) => fullName),
    [studentA.fullName, studentA2.fullName],
  );
  assert.equal(JSON.stringify(board.body).includes(studentB.fullName), false);
});

test('manual House points are positive, audited, replay-safe, and cross-tenant isolated', async () => {
  const key = crypto.randomUUID();
  const payload = { points: 12, reason: 'Student-led campus care week' };
  const created = await schoolAdminAgent
    .post(`/api/v1/school/honour-board/houses/${phoenixA.id}/points`)
    .set('Idempotency-Key', key)
    .send(payload)
    .expect(201);
  assert.equal(created.body.data.growthImpact, 'NONE');
  assert.equal(created.body.data.idempotentReplay, false);
  assert.equal(created.body.data.house.points, VERIFIED_ACHIEVEMENT_HOUSE_POINTS + payload.points);

  const replay = await schoolAdminAgent
    .post(`/api/v1/school/honour-board/houses/${phoenixA.id}/points`)
    .set('Idempotency-Key', key)
    .send(payload)
    .expect(201);
  assert.equal(replay.body.data.idempotentReplay, true);
  assert.equal(replay.body.data.house.points, created.body.data.house.points);
  await schoolAdminAgent
    .post(`/api/v1/school/honour-board/houses/${phoenixA.id}/points`)
    .set('Idempotency-Key', key)
    .send({ ...payload, points: 13 })
    .expect(409);
  assert.equal(
    await prisma.housePointEntry.count({
      where: { actorUserId: schoolAdminA.id, idempotencyKey: key },
    }),
    1,
  );
  assert.equal(
    await prisma.auditLog.count({
      where: {
        schoolId: schoolA.id,
        entityType: 'House',
        entityId: phoenixA.id,
        metadata: { path: ['source'], equals: 'house-cup-culture-points' },
      },
    }),
    1,
  );

  await prisma.featureFlag.updateMany({
    where: { schoolId: schoolB.id, key: 'houseCup.enabled' },
    data: { enabled: true },
  });
  await schoolAdminBAgent
    .post(`/api/v1/school/honour-board/houses/${phoenixA.id}/points`)
    .set('Idempotency-Key', crypto.randomUUID())
    .send(payload)
    .expect(404);
  await teacherAgent
    .post(`/api/v1/school/honour-board/houses/${phoenixA.id}/points`)
    .set('Idempotency-Key', crypto.randomUUID())
    .send(payload)
    .expect(403);
});

test('deliberate leader recognition reuses School Wall consent, review, privacy, and retries', async () => {
  const principalKey = crypto.randomUUID();
  const principalPath = `/api/v1/school/honour-board/leaders/${studentA.studentProfile.id}/feature`;
  const payload = { cycleId: cycleA.id };
  await principalAgent
    .post(principalPath)
    .set('Idempotency-Key', principalKey)
    .send(payload)
    .expect(409);
  assert.equal(
    await prisma.wallPost.count({ where: { schoolId: schoolA.id, contentType: 'ADMIN_POST' } }),
    0,
  );

  const consentA = (
    await principalAgent
      .post('/api/v1/school/wall/consents')
      .send({
        consent: {
          studentUserId: studentA.id,
          guardianName: 'Guardian A',
          grantedAt: new Date(Date.now() - 60_000).toISOString(),
        },
      })
      .expect(201)
  ).body.data;
  assert.ok(consentA.id);

  const published = await principalAgent
    .post(principalPath)
    .set('Idempotency-Key', principalKey)
    .send(payload)
    .expect(201);
  assert.equal(published.body.data.recognition.state, 'PUBLISHED');
  assert.equal(published.body.data.recognition.featured, true);
  const principalWallPostId = published.body.data.recognition.wallPost.id;
  const principalWall = await prisma.wallPost.findUnique({
    where: { id: principalWallPostId },
    include: { students: true },
  });
  assert.equal(principalWall.students[0].studentId, studentA.studentProfile.id);
  assert.doesNotMatch(`${principalWall.title} ${principalWall.body}`, /score|rank|4\.8/i);

  const principalReplay = await principalAgent
    .post(principalPath)
    .set('Idempotency-Key', principalKey)
    .send(payload)
    .expect(201);
  assert.equal(principalReplay.body.data.idempotentReplay, true);
  assert.equal(principalReplay.body.data.recognition.wallPost.id, principalWallPostId);
  assert.equal(
    await prisma.wallPost.count({
      where: { schoolId: schoolA.id, id: principalWallPostId },
    }),
    1,
  );
  await principalAgent
    .post(`/api/v1/school/honour-board/leaders/${studentA2.studentProfile.id}/feature`)
    .set('Idempotency-Key', principalKey)
    .send(payload)
    .expect(409);
  await studentAgent
    .post(principalPath)
    .set('Idempotency-Key', crypto.randomUUID())
    .send(payload)
    .expect(403);
  await schoolAdminBAgent
    .post(principalPath)
    .set('Idempotency-Key', crypto.randomUUID())
    .send(payload)
    .expect(404);

  const publicWall = await request(app).get(`/api/v1/public/wall/${schoolA.slug}`).expect(200);
  assert.equal(JSON.stringify(publicWall.body).includes(studentA.fullName), true);
  assert.doesNotMatch(JSON.stringify(publicWall.body), /score|rank|4\.8/i);

  const consentA2 = (
    await principalAgent
      .post('/api/v1/school/wall/consents')
      .send({
        consent: {
          studentUserId: studentA2.id,
          guardianName: 'Guardian A Two',
          grantedAt: new Date(Date.now() - 60_000).toISOString(),
        },
      })
      .expect(201)
  ).body.data;
  const pending = await schoolAdminAgent
    .post(`/api/v1/school/honour-board/leaders/${studentA2.studentProfile.id}/feature`)
    .set('Idempotency-Key', crypto.randomUUID())
    .send(payload)
    .expect(201);
  assert.equal(pending.body.data.recognition.state, 'PENDING_REVIEW');
  assert.equal(pending.body.data.recognition.featured, false);
  const pendingPostId = pending.body.data.recognition.wallPost.id;

  await schoolAdminAgent
    .patch(`/api/v1/school/wall/${pendingPostId}/review`)
    .send({ review: { action: 'APPROVE' } })
    .expect(403);
  await principalAgent
    .patch(`/api/v1/school/wall/${pendingPostId}/review`)
    .send({ review: { action: 'APPROVE' } })
    .expect(200);
  assert.equal(
    (
      await prisma.honourBoardEntry.findUnique({
        where: { wallPostId: pendingPostId },
      })
    ).featured,
    true,
  );

  await principalAgent.patch(`/api/v1/school/wall/consents/${consentA2.id}/revoke`).expect(200);
  const revokedEntry = await prisma.honourBoardEntry.findUnique({
    where: { wallPostId: pendingPostId },
  });
  assert.equal(revokedEntry.featured, false);
  assert.equal(revokedEntry.featuredAt, null);
  assert.equal(
    (await prisma.wallPost.findUnique({ where: { id: pendingPostId } })).status,
    'ARCHIVED',
  );
});
