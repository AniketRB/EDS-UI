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

const password = 'Staff-Dashboard7!';
const DAY_MS = 24 * 60 * 60 * 1000;
let school;
let otherSchool;
let student;
let teacher;
let principal;
let schoolAdmin;
let otherPrincipal;
let classSection;
let currentCycle;
let consecutiveAnomaly;
let foreignAnomaly;
let teacherAgent;
let studentAgent;
let principalAgent;
let schoolAdminAgent;

const day = (offset = 0) => {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + offset * DAY_MS,
  );
};

const createTenantUser = async ({ schoolId, kind, label }) => {
  const roleSlug = {
    PRINCIPAL: 'principal',
    SCHOOL_ADMIN: 'school-admin',
    TEACHER: 'teacher',
    STUDENT: 'student',
  }[kind];
  const role = await prisma.role.findUnique({
    where: { schoolId_slug: { schoolId, slug: roleSlug } },
  });
  assert.ok(role);
  const normalizedEmail = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${crypto.randomUUID()}@dashboard.edusphere.local`;
  return prisma.user.create({
    data: {
      schoolId,
      kind,
      fullName: label,
      email: normalizedEmail,
      normalizedEmail,
      passwordHash: hashPassword(password),
      status: 'ACTIVE',
      roles: { create: { roleId: role.id } },
      ...(kind === 'STUDENT'
        ? { studentProfile: { create: { schoolId, admissionNo: `ADM-${crypto.randomUUID()}` } } }
        : kind === 'TEACHER'
          ? { teacherProfile: { create: { schoolId, employeeNo: `EMP-${crypto.randomUUID()}` } } }
          : { adminProfile: { create: { schoolId, kind } } }),
    },
    include: { studentProfile: true, teacherProfile: true },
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

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  const platformAdmin = await prisma.user.findFirst({
    where: { kind: 'SYSTEM_ADMIN', schoolId: null },
  });
  assert.ok(platformAdmin);
  [school, otherSchool] = await Promise.all(
    ['Staff Dashboard School', 'Foreign Dashboard School'].map(
      async (name) =>
        (
          await OnboardingService.createSchoolTenant(
            { school: { name: `${name} ${crypto.randomUUID().slice(0, 8)}` } },
            { actor: platformAdmin, idempotencyKey: crypto.randomUUID() },
          )
        ).school,
    ),
  );
  await prisma.featureFlag.update({
    where: { schoolId_key: { schoolId: school.id, key: 'growth.enabled' } },
    data: { enabled: true },
  });
  [student, teacher, principal, schoolAdmin, otherPrincipal] = await Promise.all([
    createTenantUser({ schoolId: school.id, kind: 'STUDENT', label: 'Dashboard Student' }),
    createTenantUser({ schoolId: school.id, kind: 'TEACHER', label: 'Dashboard Teacher' }),
    createTenantUser({ schoolId: school.id, kind: 'PRINCIPAL', label: 'Dashboard Principal' }),
    createTenantUser({ schoolId: school.id, kind: 'SCHOOL_ADMIN', label: 'Dashboard Admin' }),
    createTenantUser({
      schoolId: otherSchool.id,
      kind: 'PRINCIPAL',
      label: 'Foreign Principal',
    }),
  ]);

  const [grade, section, academicYear, subject] = await Promise.all([
    prisma.gradeLevel.create({
      data: { schoolId: school.id, name: 'Grade 9 Dashboard', gradeNumber: 9 },
    }),
    prisma.section.create({ data: { schoolId: school.id, name: 'Dashboard A' } }),
    prisma.academicYear.create({
      data: {
        schoolId: school.id,
        name: 'Dashboard Current Year',
        startsOn: new Date(Date.UTC(day().getUTCFullYear(), 0, 1)),
        endsOn: new Date(Date.UTC(day().getUTCFullYear(), 11, 31)),
        isCurrent: true,
      },
    }),
    prisma.subject.create({ data: { schoolId: school.id, name: 'Dashboard Mathematics' } }),
  ]);
  classSection = await prisma.classSection.create({
    data: {
      schoolId: school.id,
      academicYearId: academicYear.id,
      gradeLevelId: grade.id,
      sectionId: section.id,
      displayName: 'Grade 9 Dashboard A',
    },
  });
  const classSubject = await prisma.classSubject.create({
    data: { classSectionId: classSection.id, subjectId: subject.id },
  });
  await Promise.all([
    prisma.studentEnrollment.create({
      data: {
        studentId: student.studentProfile.id,
        academicYearId: academicYear.id,
        classSectionId: classSection.id,
        rollNo: 'D-01',
      },
    }),
    prisma.teacherAssignment.create({
      data: {
        teacherId: teacher.teacherProfile.id,
        classSectionId: classSection.id,
        role: 'CLASS_TEACHER',
        isPrimary: true,
      },
    }),
  ]);

  const [previousCycle, cycle] = await Promise.all([
    prisma.growthCycle.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        cycleNumber: 1,
        startsOn: day(-40),
        endsOn: day(-26),
        status: 'COMPUTED',
      },
    }),
    prisma.growthCycle.create({
      data: {
        schoolId: school.id,
        academicYearId: academicYear.id,
        cycleNumber: 2,
        startsOn: day(-20),
        endsOn: day(-6),
        status: 'FROZEN',
      },
    }),
  ]);
  currentCycle = cycle;
  const state = await prisma.growthState.findUnique({ where: { code: 'steady' } });
  await prisma.growthScoreSnapshot.create({
    data: {
      studentId: student.studentProfile.id,
      cycleId: previousCycle.id,
      growthStateId: state?.id,
      overallScore: 3.2,
      direction: 'STEADY',
      summary: 'Prior-cycle fixture',
    },
  });
  const priorAchievement = await prisma.achievement.create({
    data: {
      studentId: student.studentProfile.id,
      classSectionId: classSection.id,
      submittedByUserId: teacher.id,
      loggedByTeacherId: teacher.teacherProfile.id,
      verifiedByTeacherId: teacher.teacherProfile.id,
      title: 'Prior cycle achievement',
      category: 'Academic',
      status: 'VERIFIED',
      verifiedAt: day(-30),
    },
  });
  await Promise.all([
    prisma.achievement.create({
      data: {
        studentId: student.studentProfile.id,
        classSectionId: classSection.id,
        submittedByUserId: teacher.id,
        loggedByTeacherId: teacher.teacherProfile.id,
        verifiedByTeacherId: teacher.teacherProfile.id,
        title: 'Current cycle achievement one',
        category: 'Academic',
        status: 'VERIFIED',
        verifiedAt: day(-15),
      },
    }),
    prisma.achievement.create({
      data: {
        studentId: student.studentProfile.id,
        classSectionId: classSection.id,
        submittedByUserId: teacher.id,
        loggedByTeacherId: teacher.teacherProfile.id,
        verifiedByTeacherId: teacher.teacherProfile.id,
        title: 'Current cycle achievement two',
        category: 'Leadership',
        status: 'VERIFIED',
        verifiedAt: day(-10),
      },
    }),
  ]);

  [teacherAgent, studentAgent, principalAgent, schoolAdminAgent] = await Promise.all([
    login(teacher),
    login(student),
    login(principal),
    login(schoolAdmin),
  ]);
  const recalculated = await principalAgent
    .post(`/api/v1/school/growth/cycles/${currentCycle.id}/recalculate`)
    .send({ reason: 'Validate achievement spike governance' });
  assert.equal(recalculated.status, 200, JSON.stringify(recalculated.body));
  const spike = await prisma.anomalyFlag.findFirst({
    where: {
      cycleId: currentCycle.id,
      type: 'ACHIEVEMENT_CYCLE_SPIKE',
      subjectId: student.studentProfile.id,
    },
  });
  assert.deepEqual(spike?.details, {
    previousVerifiedCount: 1,
    currentVerifiedCount: 2,
    multiplier: 2,
    thresholdMultiplier: 2,
  });

  const currentSnapshot = await prisma.growthScoreSnapshot.findFirst({
    where: { studentId: student.studentProfile.id, cycleId: currentCycle.id, isCurrent: true },
  });
  await Promise.all([
    prisma.growthScoreSnapshot.update({
      where: { id: currentSnapshot.id },
      data: { overallScore: 2.4, direction: 'NEEDS_ATTENTION' },
    }),
    prisma.studentProfile.update({
      where: { id: student.studentProfile.id },
      data: { currentGrowthScore: 2.4, currentGrowthState: 'Needs Support' },
    }),
  ]);

  const homework = await prisma.resource.create({
    data: {
      schoolId: school.id,
      teacherUserId: teacher.id,
      classSectionId: classSection.id,
      classSubjectId: classSubject.id,
      type: 'HOMEWORK',
      targetType: 'WHOLE_CLASS',
      title: 'Dashboard homework',
      deadline: day(3),
      audiences: { create: { studentId: student.studentProfile.id } },
    },
  });
  const quiz = await prisma.quiz.create({
    data: {
      schoolId: school.id,
      classSectionId: classSection.id,
      classSubjectId: classSubject.id,
      teacherUserId: teacher.id,
      title: 'Dashboard quiz',
      deadline: day(2),
      answerKeyUnlockAt: day(2),
      status: 'PUBLISHED',
      totalMarks: 10,
    },
  });
  const helpfulTag = await prisma.observationTag.findUnique({
    where: { schoolId_slug: { schoolId: school.id, slug: 'helpful' } },
  });
  await Promise.all([
    prisma.homeworkSubmission.create({
      data: {
        resourceId: homework.id,
        studentId: student.studentProfile.id,
        status: 'SUBMITTED',
        response: 'Completed',
        submittedAt: new Date(),
      },
    }),
    prisma.quizAttempt.create({
      data: {
        quizId: quiz.id,
        studentId: student.studentProfile.id,
        status: 'AUTO_SCORED',
        score: 8,
        maxScore: 10,
        submittedAt: new Date(),
      },
    }),
    prisma.workUpdate.createMany({
      data: [1, 2, 3, 4].map((index) => ({
        teacherUserId: teacher.id,
        text: `Dashboard work update ${index}`,
      })),
    }),
    prisma.echo.create({
      data: {
        studentId: student.studentProfile.id,
        classSectionId: classSection.id,
        text: 'Pending dashboard Echo',
        status: 'PENDING',
      },
    }),
    prisma.echo.create({
      data: {
        studentId: student.studentProfile.id,
        classSectionId: classSection.id,
        text: 'Class-approved School Echo nomination',
        status: 'APPROVED',
        schoolWideVisible: false,
      },
    }),
    prisma.observation.create({
      data: {
        studentId: student.studentProfile.id,
        teacherUserId: teacher.id,
        cycleId: currentCycle.id,
        tagId: helpfulTag.id,
        type: 'PRAISE',
        note: 'Safe own observation',
        rating: 8,
      },
    }),
    prisma.activityEvent.create({
      data: {
        schoolId: school.id,
        studentId: student.studentProfile.id,
        cycleId: currentCycle.id,
        type: 'QUIZ_SCORE',
        sourceType: 'QUIZ',
        sourceId: quiz.id,
        points: 80,
        reason: 'Internal evidence must stay private',
      },
    }),
    prisma.wallPost.create({
      data: {
        schoolId: school.id,
        scope: 'SCHOOL',
        contentType: 'ADMIN_POST',
        authorUserId: principal.id,
        title: 'Pending dashboard Wall post',
        status: 'PENDING_REVIEW',
      },
    }),
  ]);
  consecutiveAnomaly = await prisma.anomalyFlag.create({
    data: {
      cycleId: currentCycle.id,
      type: 'ACHIEVEMENT_CONSECUTIVE_VERIFIER',
      subjectType: 'STUDENT',
      subjectId: student.studentProfile.id,
      details: {
        teacherUserId: teacher.id,
        achievementId: priorAchievement.id,
        consecutiveVerifications: 4,
      },
    },
  });

  const otherYear = await prisma.academicYear.create({
    data: {
      schoolId: otherSchool.id,
      name: 'Foreign Dashboard Year',
      startsOn: new Date(Date.UTC(day().getUTCFullYear(), 0, 1)),
      endsOn: new Date(Date.UTC(day().getUTCFullYear(), 11, 31)),
      isCurrent: true,
    },
  });
  const otherCycle = await prisma.growthCycle.create({
    data: {
      schoolId: otherSchool.id,
      academicYearId: otherYear.id,
      cycleNumber: 1,
      startsOn: day(-20),
      endsOn: day(-6),
      status: 'FROZEN',
    },
  });
  foreignAnomaly = await prisma.anomalyFlag.create({
    data: {
      cycleId: otherCycle.id,
      type: 'GROWTH_SCORE_JUMP',
      subjectType: 'STUDENT',
      details: { previousScore: 1, currentScore: 5, absoluteJump: 4, threshold: 1.2 },
    },
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('teacher dashboard is relationship scoped and permission-derived', async () => {
  const response = await teacherAgent.get('/api/v1/school/dashboard/teacher').expect(200);
  assert.equal(response.body.data.scopedStudentCount, 1);
  assert.equal(response.body.data.classSummaries.length, 1);
  assert.equal(response.body.data.classSummaries[0].studentCount, 1);
  assert.equal(response.body.data.homeworkTracker.submissions.SUBMITTED, 1);
  assert.equal(response.body.data.atRiskStudents.total, 1);
  assert.equal(response.body.data.recentLogs.length, 3);
  assert.equal(response.body.data.pendingEchoCount, 1);
  assert.equal(response.body.data.activeQuizCount, 1);
  assert.deepEqual(
    response.body.data.quickActions.map(({ key }) => key),
    ['CREATE_QUIZ', 'MODERATE_SPARK', 'ASK_A_RESPONSE'],
  );
  await studentAgent.get('/api/v1/school/dashboard/teacher').expect(403);
});

test('teacher Growth analytics exposes safe class, student, and own-observation projections', async () => {
  const list = await teacherAgent
    .get(
      `/api/v1/school/dashboard/teacher/growth/classes/${classSection.id}/students?filter=AT_RISK`,
    )
    .expect(200);
  assert.equal(list.body.data.items.length, 1);
  assert.equal(list.body.data.items[0].scoreBand, 'RED');
  assert.equal('email' in list.body.data.items[0], false);

  const detail = await teacherAgent
    .get(`/api/v1/school/dashboard/teacher/growth/students/${student.studentProfile.id}`)
    .expect(200);
  assert.equal(detail.body.data.dimensions.length, 4);
  assert.equal(detail.body.data.ownObservations.length, 1);
  assert.equal(detail.body.data.subjectPerformance[0].averagePercent, 80);
  assert.deepEqual(Object.keys(detail.body.data.recentActivity[0]).sort(), [
    'createdAt',
    'label',
    'type',
  ]);
  assert.equal(detail.body.data.allowedActions.logAchievement, true);
  await teacherAgent
    .get(`/api/v1/school/dashboard/teacher/growth/students/${crypto.randomUUID()}`)
    .expect(404);
});

test('staff student profile is complete, role-scoped, and tenant isolated', async () => {
  const path = `/api/v1/school/students/${student.id}/profile`;
  const teacherProfile = await teacherAgent.get(path).expect(200);
  assert.equal(teacherProfile.headers['cache-control'], 'private, no-store');
  assert.equal(teacherProfile.body.data.student.userId, student.id);
  assert.equal(teacherProfile.body.data.enrollment.classSection.id, classSection.id);
  assert.equal(teacherProfile.body.data.access.mode, 'MAPPED_CLASS');
  assert.equal(teacherProfile.body.data.access.contactVisible, true);
  assert.equal(teacherProfile.body.data.access.observationScope, 'OWN');
  assert.equal(teacherProfile.body.data.allowedActions.addObservation, true);
  assert.equal(teacherProfile.body.data.safeguarding, null);
  assert.equal(teacherProfile.body.data.engagement.quizAttemptCount, 1);
  assert.equal(teacherProfile.body.data.engagement.homeworkSubmissionCount, 1);
  assert.equal(teacherProfile.body.data.engagement.echoCount, 2);
  assert.equal(teacherProfile.body.data.academics.quizAttempts[0].percent, 80);
  assert.equal(teacherProfile.body.data.observations.length, 1);
  assert.equal(teacherProfile.body.data.observations[0].note, 'Safe own observation');
  assert.equal(teacherProfile.body.data.recentActivity[0].label, 'Quiz result recorded');
  assert.equal(
    JSON.stringify(teacherProfile.body).includes('Internal evidence must stay private'),
    false,
  );
  assert.equal(JSON.stringify(teacherProfile.body).includes('responseText'), false);
  assert.equal(JSON.stringify(teacherProfile.body).includes('metadata'), false);

  const principalProfile = await principalAgent.get(path).expect(200);
  assert.equal(principalProfile.body.data.access.mode, 'SCHOOL_OVERSIGHT');
  assert.equal(principalProfile.body.data.access.safeguardingVisible, true);
  assert.equal(principalProfile.body.data.allowedActions.addObservation, false);
  assert.ok(principalProfile.body.data.safeguarding);
  assert.equal(principalProfile.body.data.student.contact.email, student.email);

  const foreignAgent = await login(otherPrincipal);
  await foreignAgent.get(path).expect(404);
  await studentAgent.get(path).expect(403);
  await teacherAgent.get(`/api/v1/school/students/${crypto.randomUUID()}/profile`).expect(404);
});

test('admin dashboard and Growth summary keep rankings staff-only and read-only', async () => {
  const dashboard = await schoolAdminAgent.get('/api/v1/school/dashboard/admin').expect(200);
  assert.equal(dashboard.body.data.summary.activeStudents, 1);
  assert.equal(dashboard.body.data.summary.atRiskClassCount, 1);
  assert.equal(dashboard.body.data.classPerformanceRankings.length, 1);
  assert.equal(dashboard.body.data.growthCycle.totalDays, 15);
  assert.equal(dashboard.body.data.growthCycle.canRecalculate, false);

  const growth = await principalAgent.get('/api/v1/school/dashboard/admin/growth').expect(200);
  assert.deepEqual(
    growth.body.data.dimensions.map(({ weightPercent }) => weightPercent),
    [35, 30, 20, 15],
  );
  assert.equal(growth.body.data.interventions.readOnly, false);
  assert.deepEqual(growth.body.data.interventions.availableActions, ['ALERT_CLASS_TEACHER']);
  assert.equal(growth.body.data.topPerformers.autoPublished, false);
  await studentAgent.get('/api/v1/school/dashboard/admin').expect(403);
  await studentAgent.get('/api/v1/school/dashboard/admin/growth').expect(403);
});

test('admin staff activity excludes work logs and intervention alerts are generic and idempotent', async () => {
  const activity = await schoolAdminAgent
    .get('/api/v1/school/dashboard/admin/staff-activity')
    .query({ search: 'Dashboard Teacher' })
    .expect(200);
  assert.equal(activity.body.data.items.length, 1);
  assert.equal(activity.body.data.items[0].teacher.userId, teacher.id);
  assert.equal(activity.body.data.items[0].metrics.resourcesShared, 1);
  assert.equal(activity.body.data.items[0].metrics.quizzesCreated, 1);
  assert.equal(activity.body.data.items[0].metrics.averageStudentGrowth, 2.4);
  assert.match(activity.body.data.privacy, /private Work Update text and totals are excluded/i);
  assert.equal(JSON.stringify(activity.body).includes('Dashboard work update'), false);
  assert.equal(JSON.stringify(activity.body).includes('recentLogs'), false);
  await studentAgent.get('/api/v1/school/dashboard/admin/staff-activity').expect(403);

  const sensitiveReason = `Private admin context ${crypto.randomUUID()}`;
  const path = `/api/v1/school/dashboard/admin/growth/students/${student.studentProfile.id}/alert-class-teacher`;
  const created = await principalAgent.post(path).send({ reason: sensitiveReason }).expect(200);
  assert.equal(created.body.data.idempotentReplay, false);
  assert.equal(created.body.data.recipientCount, 1);
  const replay = await principalAgent
    .post(path)
    .send({ reason: 'A retry must not create another alert' })
    .expect(200);
  assert.equal(replay.body.data.idempotentReplay, true);
  assert.equal(replay.body.data.notificationId, created.body.data.notificationId);

  const notification = await prisma.notification.findUnique({
    where: { id: created.body.data.notificationId },
    include: { recipients: true },
  });
  assert.equal(notification.sourceType, 'GROWTH_INTERVENTION_ALERT');
  assert.equal(notification.recipients[0].userId, teacher.id);
  assert.equal(JSON.stringify(notification).includes(student.fullName), false);
  assert.equal(JSON.stringify(notification).includes(sensitiveReason), false);
  const audit = await prisma.auditLog.findFirst({
    where: {
      schoolId: school.id,
      entityType: 'GrowthInterventionAlert',
      entityId: notification.id,
    },
  });
  assert.ok(audit);
  assert.equal(JSON.stringify(audit).includes(sensitiveReason), false);
});

test('Principal anomaly projections redact stored IDs and enforce tenant isolation', async () => {
  const response = await principalAgent
    .get('/api/v1/school/dashboard/admin/anomalies?state=OPEN')
    .expect(200);
  assert.equal(
    response.body.data.items.some(({ id }) => id === consecutiveAnomaly.id),
    true,
  );
  assert.equal(
    response.body.data.items.some(({ id }) => id === foreignAnomaly.id),
    false,
  );
  const projected = response.body.data.items.find(({ id }) => id === consecutiveAnomaly.id);
  assert.equal(projected.evidence.consecutiveVerifications, 4);
  assert.equal(projected.evidence.verifier.fullName, teacher.fullName);
  assert.equal(JSON.stringify(projected).includes('achievementId'), false);
  assert.equal(JSON.stringify(projected).includes('teacherUserId'), false);
  await schoolAdminAgent.get('/api/v1/school/dashboard/admin/anomalies').expect(403);
  await studentAgent.get('/api/v1/school/dashboard/admin/anomalies').expect(403);
  await principalAgent
    .get(`/api/v1/school/dashboard/admin/anomalies/${foreignAnomaly.id}`)
    .expect(404);
});

test('anomaly resolution requires a reason and is audited idempotently', async () => {
  const path = `/api/v1/school/dashboard/admin/anomalies/${consecutiveAnomaly.id}/resolve`;
  await principalAgent.patch(path).send({ reason: 'short' }).expect(400);
  const resolved = await principalAgent
    .patch(path)
    .send({ reason: 'Reviewed with the Class Teacher and evidence owner' })
    .expect(200);
  assert.equal(resolved.body.data.replay, false);
  assert.equal(resolved.body.data.anomaly.state, 'RESOLVED');

  const replay = await principalAgent
    .patch(path)
    .send({ reason: 'A different replay reason must not overwrite history' })
    .expect(200);
  assert.equal(replay.body.data.replay, true);
  assert.equal(
    replay.body.data.anomaly.resolution.reason,
    'Reviewed with the Class Teacher and evidence owner',
  );
  const auditCount = await prisma.auditLog.count({
    where: {
      schoolId: school.id,
      entityType: 'AnomalyFlag',
      entityId: consecutiveAnomaly.id,
      action: 'UPDATE',
      metadata: { equals: { source: 'principal-anomaly-governance' } },
    },
  });
  assert.equal(auditCount, 1);
  await principalAgent
    .patch(`/api/v1/school/dashboard/admin/anomalies/${foreignAnomaly.id}/resolve`)
    .send({ reason: 'Cross-tenant resolution must remain impossible' })
    .expect(404);
});
