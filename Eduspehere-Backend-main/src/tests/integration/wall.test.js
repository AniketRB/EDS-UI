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

const password = 'Wall-Workflow7!';
let schoolA;
let schoolB;
let principalA;
let schoolAdminA;
let teacherA;
let schoolAdminB;
let studentA;
let principalAgent;
let schoolAdminAgent;
let teacherAgent;
let schoolAdminBAgent;
let studentAgent;
let classSection;
let sparkSelection;
let teacherPost;
let consent;
let consentEvidenceAssetId;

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
  const email = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@wall.edusphere.local`;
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
          : { studentProfile: { create: { schoolId, admissionNo: `W-${crypto.randomUUID()}` } } }),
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

const createVaultDocument = async (user) => {
  const checksum = crypto.randomBytes(32).toString('hex');
  const asset = await prisma.mediaAsset.create({
    data: {
      schoolId: user.schoolId,
      checksum,
      url: `https://media.edusphere.local/${checksum}.pdf`,
      kind: 'DOCUMENT',
      originalName: 'guardian-consent.pdf',
      mimeType: 'application/pdf',
      byteSize: 128,
    },
  });
  await prisma.mediaLibraryItem.create({
    data: {
      schoolId: user.schoolId,
      userId: user.id,
      assetId: asset.id,
      label: 'guardian-consent.pdf',
    },
  });
  return asset.id;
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
      { school: { name: `Wall School A ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  schoolB = (
    await OnboardingService.createSchoolTenant(
      { school: { name: `Wall School B ${suffix}` } },
      { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
    )
  ).school;
  await prisma.featureFlag.updateMany({
    where: { schoolId: { in: [schoolA.id, schoolB.id] }, key: 'schoolWall.enabled' },
    data: { enabled: true },
  });

  [principalA, schoolAdminA, teacherA, schoolAdminB, studentA] = await Promise.all([
    createUser({ schoolId: schoolA.id, kind: 'PRINCIPAL', label: 'Wall Principal A' }),
    createUser({ schoolId: schoolA.id, kind: 'SCHOOL_ADMIN', label: 'Wall Admin A' }),
    createUser({ schoolId: schoolA.id, kind: 'TEACHER', label: 'Wall Teacher A' }),
    createUser({ schoolId: schoolB.id, kind: 'SCHOOL_ADMIN', label: 'Wall Admin B' }),
    createUser({ schoolId: schoolA.id, kind: 'STUDENT', label: 'Wall Student A' }),
  ]);
  consentEvidenceAssetId = await createVaultDocument(schoolAdminA);
  [principalAgent, schoolAdminAgent, teacherAgent, schoolAdminBAgent, studentAgent] =
    await Promise.all([
      login(principalA),
      login(schoolAdminA),
      login(teacherA),
      login(schoolAdminB),
      login(studentA),
    ]);

  const academicYear = await prisma.academicYear.create({
    data: {
      schoolId: schoolA.id,
      name: `Wall Year ${crypto.randomUUID().slice(0, 8)}`,
      startsOn: new Date('2026-04-01T00:00:00.000Z'),
      endsOn: new Date('2027-03-31T00:00:00.000Z'),
      isCurrent: true,
    },
  });
  const grade = await prisma.gradeLevel.create({
    data: {
      schoolId: schoolA.id,
      name: `Wall Grade ${crypto.randomUUID().slice(0, 8)}`,
      gradeNumber: 9,
    },
  });
  const section = await prisma.section.create({
    data: { schoolId: schoolA.id, name: `Wall ${crypto.randomUUID().slice(0, 8)}` },
  });
  classSection = await prisma.classSection.create({
    data: {
      schoolId: schoolA.id,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: 'Wall Grade 9 A',
    },
  });
  await prisma.studentEnrollment.create({
    data: {
      studentId: studentA.studentProfile.id,
      academicYearId: academicYear.id,
      classSectionId: classSection.id,
      rollNo: 'WL-01',
      isCurrent: true,
    },
  });
  await prisma.teacherAssignment.create({
    data: {
      teacherId: teacherA.teacherProfile.id,
      classSectionId: classSection.id,
      role: 'CLASS_TEACHER',
      isPrimary: true,
    },
  });

  const prompt = await prisma.sparkPrompt.create({
    data: {
      schoolId: schoolA.id,
      classSectionId: classSection.id,
      createdByUserId: teacherA.id,
      promptText: 'How can we make our classroom more welcoming?',
      promptDate: new Date('2026-07-06T00:00:00.000Z'),
      launchAt: new Date('2026-07-06T02:30:00.000Z'),
      deadlineAt: new Date('2026-07-06T18:30:00.000Z'),
      status: 'CLOSED',
    },
  });
  const response = await prisma.sparkResponse.create({
    data: {
      promptId: prompt.id,
      studentId: studentA.studentProfile.id,
      classSectionId: classSection.id,
      responseText: 'Listen first, then invite every person to contribute one thoughtful idea.',
      status: 'SELECTED_FOR_WALL',
      selectedForWall: true,
      nameHiddenDuringSelection: false,
      moderatedByUserId: teacherA.id,
      moderatedAt: new Date(),
    },
  });
  sparkSelection = await prisma.sparkWallSelection.create({
    data: {
      classSectionId: classSection.id,
      weekStart: new Date('2026-07-06T00:00:00.000Z'),
      selectedByUserId: teacherA.id,
      responseIds: [response.id],
      namesRevealed: true,
      lockedAt: new Date(),
    },
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('teacher submits a canonical Spark pick with retry protection and no public leak', async () => {
  await request(app).get('/api/v1/school/wall').expect(401);
  await studentAgent.get('/api/v1/school/wall').expect(403);

  const idempotencyKey = crypto.randomUUID();
  const payload = {
    post: {
      scope: 'CLASS',
      classSectionId: classSection.id,
      contentType: 'SPARK_PICK',
      title: 'This week’s thoughtful Spark voice',
      body: 'A practical idea selected through the identity-blind weekly review.',
      sourceId: sparkSelection.id,
    },
  };
  const created = await teacherAgent
    .post('/api/v1/school/wall')
    .set('Idempotency-Key', idempotencyKey)
    .send(payload);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  teacherPost = created.body.data.post;
  assert.equal(teacherPost.status, 'PUBLISHED');
  assert.equal(teacherPost.consentFlag, false);
  assert.equal(teacherPost.students.length, 1);
  assert.equal(teacherPost.students[0].user.fullName, studentA.fullName);
  assert.equal(created.body.data.idempotentReplay, false);
  const classNotification = await prisma.notification.findFirstOrThrow({
    where: { sourceType: 'CLASS_WALL_PUBLISHED', sourceId: teacherPost.id },
    include: { recipients: true, classAudiences: true },
  });
  assert.equal(classNotification.recipients.length, 0);
  assert.equal(classNotification.classAudiences[0].classSectionId, classSection.id);

  const replay = await teacherAgent
    .post('/api/v1/school/wall')
    .set('Idempotency-Key', idempotencyKey)
    .send(payload)
    .expect(201);
  assert.equal(replay.body.data.post.id, teacherPost.id);
  assert.equal(replay.body.data.idempotentReplay, true);
  await teacherAgent
    .post('/api/v1/school/wall')
    .set('Idempotency-Key', idempotencyKey)
    .send({ post: { ...payload.post, title: 'Conflicting retry' } })
    .expect(409);

  await schoolAdminBAgent
    .post('/api/v1/school/wall')
    .set('Idempotency-Key', crypto.randomUUID())
    .send(payload)
    .expect(404);
  const publicBeforeConsent = await request(app)
    .get(`/api/v1/public/wall/${schoolA.slug}`)
    .expect(200);
  assert.deepEqual(publicBeforeConsent.body.data.items, []);
});

test('consent and independent admin approval publish only the intended tenant projection', async () => {
  await schoolAdminBAgent
    .post('/api/v1/school/wall/consents')
    .send({
      consent: {
        studentUserId: studentA.id,
        guardianName: 'Guardian A',
        grantedAt: new Date(Date.now() - 60_000).toISOString(),
      },
    })
    .expect(404);

  const recorded = await schoolAdminAgent
    .post('/api/v1/school/wall/consents')
    .send({
      consent: {
        studentUserId: studentA.id,
        guardianName: 'Guardian A',
        evidenceAssetId: consentEvidenceAssetId,
        grantedAt: new Date(Date.now() - 60_000).toISOString(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
    })
    .expect(201);
  consent = recorded.body.data;
  assert.equal(consent.student.user.id, studentA.id);

  const approved = await schoolAdminAgent.post(
    `/api/v1/school/wall/${teacherPost.id}/promote-school`,
  );
  assert.equal(approved.status, 200, JSON.stringify(approved.body));
  assert.equal(approved.body.data.post.status, 'PUBLISHED');
  assert.equal(
    (
      await prisma.wallPostReview.findFirstOrThrow({
        where: { postId: approved.body.data.post.id },
      })
    ).action,
    'PROMOTE_CLASS_TO_SCHOOL',
  );
  assert.equal(approved.body.data.idempotentReplay, false);
  const schoolNotification = await prisma.notification.findFirstOrThrow({
    where: { sourceType: 'SCHOOL_WALL_PUBLISHED', sourceId: approved.body.data.post.id },
  });
  assert.equal(schoolNotification.allStudents, true);

  const publicA = await request(app).get(`/api/v1/public/wall/${schoolA.slug}`).expect(200);
  assert.equal(publicA.body.data.school.slug, schoolA.slug);
  assert.equal(publicA.body.data.items.length, 1);
  const publicPost = publicA.body.data.items[0];
  assert.deepEqual(Object.keys(publicPost).sort(), [
    'author',
    'body',
    'contentType',
    'id',
    'media',
    'pinExpiry',
    'publishedAt',
    'students',
    'title',
  ]);
  assert.deepEqual(Object.keys(publicPost.students[0]).sort(), ['avatarUrl', 'fullName']);
  assert.equal(publicPost.author.fullName, teacherA.fullName);
  const publicB = await request(app).get(`/api/v1/public/wall/${schoolB.slug}`).expect(200);
  assert.deepEqual(publicB.body.data.items, []);

  await principalAgent
    .patch('/api/v1/school/profile')
    .send({ school: { publicWallEnabled: false } })
    .expect(200);
  await request(app).get(`/api/v1/public/wall/${schoolA.slug}`).expect(404);
  await principalAgent
    .patch('/api/v1/school/profile')
    .send({ school: { publicWallEnabled: true } })
    .expect(200);
});

test('requested changes resubmit safely and School Admin self-review is forbidden', async () => {
  const teacherDraft = await schoolAdminAgent
    .post('/api/v1/school/wall')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      post: {
        scope: 'SCHOOL',
        contentType: 'TEACHER_POST',
        title: 'A classroom reflection',
        body: 'The first version of a teacher-authored reflection.',
      },
    })
    .expect(201);
  const requested = await principalAgent
    .patch(`/api/v1/school/wall/${teacherDraft.body.data.post.id}/review`)
    .send({
      review: {
        action: 'REQUEST_CHANGES',
        note: 'Please add one concrete example from the classroom activity.',
      },
    })
    .expect(200);
  assert.equal(requested.body.data.post.status, 'REQUESTED_CHANGES');
  const revised = await schoolAdminAgent
    .patch(`/api/v1/school/wall/${teacherDraft.body.data.post.id}`)
    .send({
      post: {
        body: 'Students used a listening circle and invited every classmate to contribute.',
      },
    })
    .expect(200);
  assert.equal(revised.body.data.status, 'PENDING_REVIEW');
  await principalAgent
    .patch(`/api/v1/school/wall/${teacherDraft.body.data.post.id}/review`)
    .send({ review: { action: 'APPROVE' } })
    .expect(200);

  const adminDraft = await schoolAdminAgent
    .post('/api/v1/school/wall')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      post: {
        scope: 'SCHOOL',
        contentType: 'ADMIN_POST',
        title: 'School Admin notice',
        body: 'This notice requires an independent review before publication.',
      },
    })
    .expect(201);
  assert.equal(adminDraft.body.data.post.status, 'PENDING_REVIEW');
  await schoolAdminAgent
    .patch(`/api/v1/school/wall/${adminDraft.body.data.post.id}/review`)
    .send({ review: { action: 'APPROVE' } })
    .expect(403);
  await principalAgent
    .patch(`/api/v1/school/wall/${adminDraft.body.data.post.id}/review`)
    .send({ review: { action: 'APPROVE' } })
    .expect(200);
});

test('principal publishes an approved Echo directly, then consent revocation archives linked posts', async () => {
  const echo = await prisma.echo.create({
    data: {
      studentId: studentA.studentProfile.id,
      classSectionId: classSection.id,
      text: 'A named reflection that was approved for the internal Echo board.',
      status: 'APPROVED',
      moderatedByUserId: teacherA.id,
      schoolWideVisible: true,
      moderatedAt: new Date(),
    },
  });
  const elevated = await principalAgent
    .post('/api/v1/school/wall')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      post: {
        scope: 'SCHOOL',
        contentType: 'ECHO_HIGHLIGHT',
        title: 'Echo highlight',
        body: 'A thoughtful reflection elevated by school leadership.',
        sourceId: echo.id,
      },
    })
    .expect(201);
  assert.equal(elevated.body.data.post.status, 'PUBLISHED');
  assert.equal(elevated.body.data.post.students[0].user.fullName, studentA.fullName);

  const revoked = await schoolAdminAgent
    .patch(`/api/v1/school/wall/consents/${consent.id}/revoke`)
    .expect(200);
  assert.equal(revoked.body.data.idempotentReplay, false);
  assert.ok(revoked.body.data.archivedPostCount >= 2);
  const replay = await schoolAdminAgent
    .patch(`/api/v1/school/wall/consents/${consent.id}/revoke`)
    .expect(200);
  assert.equal(replay.body.data.idempotentReplay, true);
  assert.equal(replay.body.data.archivedPostCount, 0);

  const publicAfterRevoke = await request(app)
    .get(`/api/v1/public/wall/${schoolA.slug}`)
    .expect(200);
  assert.equal(
    publicAfterRevoke.body.data.items.some((post) => post.id === teacherPost.id),
    false,
  );
  assert.equal(
    publicAfterRevoke.body.data.items.some((post) => post.id === elevated.body.data.post.id),
    false,
  );
});

test('Friday maintenance auto-publishes one consent-valid locked Spark selection exactly once', async () => {
  await schoolAdminAgent
    .post('/api/v1/school/wall/consents')
    .send({
      consent: {
        studentUserId: studentA.id,
        guardianName: 'Guardian A',
        grantedAt: new Date(Date.now() - 60_000).toISOString(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
    })
    .expect(201);
  const prompt = await prisma.sparkPrompt.create({
    data: {
      schoolId: schoolA.id,
      classSectionId: classSection.id,
      createdByUserId: teacherA.id,
      promptText: 'What thoughtful choice helped your class this week?',
      promptDate: new Date('2026-06-29T00:00:00.000Z'),
      launchAt: new Date('2026-06-29T02:30:00.000Z'),
      deadlineAt: new Date('2026-06-29T18:30:00.000Z'),
      status: 'CLOSED',
    },
  });
  const response = await prisma.sparkResponse.create({
    data: {
      promptId: prompt.id,
      studentId: studentA.studentProfile.id,
      classSectionId: classSection.id,
      responseText:
        'We paused, listened to two different viewpoints, and combined the strongest ideas.',
      status: 'SELECTED_FOR_WALL',
      selectedForWall: true,
      nameHiddenDuringSelection: true,
      moderatedByUserId: teacherA.id,
      moderatedAt: new Date(),
    },
  });
  const selection = await prisma.sparkWallSelection.create({
    data: {
      classSectionId: classSection.id,
      weekStart: new Date('2026-06-29T00:00:00.000Z'),
      selectedByUserId: teacherA.id,
      responseIds: [response.id],
      namesRevealed: true,
      lockedAt: new Date(),
    },
  });

  const scan = await schoolAdminAgent.post('/api/v1/school/wall/overdue-scan').expect(200);
  assert.ok(scan.body.data.publishedSparkSelectionCount >= 1);
  const published = await prisma.wallPost.findFirst({
    where: {
      schoolId: schoolA.id,
      sourceType: 'SPARK_SELECTION',
      sourceId: selection.id,
    },
  });
  assert.equal(published.status, 'PUBLISHED');
  assert.match(published.body, /listened to two different viewpoints/);
  assert.equal(
    await prisma.notification.count({
      where: { sourceType: 'SPARK_WALL_PUBLICATION', sourceId: published.id },
    }),
    1,
  );
  const replay = await schoolAdminAgent.post('/api/v1/school/wall/overdue-scan').expect(200);
  assert.equal(replay.body.data.publishedSparkSelectionCount, 0);
  assert.equal(
    await prisma.wallPost.count({
      where: { sourceType: 'SPARK_SELECTION', sourceId: selection.id },
    }),
    1,
  );
});

test('hourly scan archives expired pins and timed-out reviews once', async () => {
  const direct = await principalAgent
    .post('/api/v1/school/wall')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      post: {
        scope: 'SCHOOL',
        contentType: 'ADMIN_POST',
        title: 'Time-limited public notice',
        body: 'This item is automatically archived when its pin expires.',
        pinExpiry: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      },
    })
    .expect(201);
  const pending = await schoolAdminAgent
    .post('/api/v1/school/wall')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({
      post: {
        scope: 'SCHOOL',
        contentType: 'TEACHER_POST',
        title: 'Review timeout fixture',
        body: 'This unreviewed post is archived after the configured moderation window.',
      },
    })
    .expect(201);
  await prisma.$transaction([
    prisma.wallPost.update({
      where: { id: direct.body.data.post.id },
      data: { pinExpiry: new Date(Date.now() - 60_000) },
    }),
    prisma.wallPost.update({
      where: { id: pending.body.data.post.id },
      data: { reviewDeadlineAt: new Date(Date.now() - 60_000) },
    }),
  ]);

  const scan = await schoolAdminAgent.post('/api/v1/school/wall/overdue-scan').expect(200);
  assert.equal(scan.body.data.archivedReviewCount, 1);
  assert.ok(scan.body.data.archivedPublishedCount >= 1);
  const [archivedDirect, archivedPending, timeoutNotifications] = await Promise.all([
    prisma.wallPost.findUnique({ where: { id: direct.body.data.post.id } }),
    prisma.wallPost.findUnique({ where: { id: pending.body.data.post.id } }),
    prisma.notification.count({
      where: { sourceType: 'WALL_REVIEW_TIMEOUT', sourceId: pending.body.data.post.id },
    }),
  ]);
  assert.equal(archivedDirect.status, 'ARCHIVED');
  assert.equal(archivedPending.status, 'ARCHIVED');
  assert.equal(timeoutNotifications, 1);

  const replay = await schoolAdminAgent.post('/api/v1/school/wall/overdue-scan').expect(200);
  assert.equal(replay.body.data.archivedReviewCount, 0);
  assert.equal(
    await prisma.notification.count({
      where: { sourceType: 'WALL_REVIEW_TIMEOUT', sourceId: pending.body.data.post.id },
    }),
    1,
  );
});
