import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import v1Routes from '@/routes/v1/index.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1', v1Routes);

const systemAdmin = {
  email: process.env.SEED_SYSTEM_ADMIN_EMAIL || 'system.admin@edusphere.local',
  password: process.env.SEED_SYSTEM_ADMIN_PASSWORD,
};

let agent;
let schoolId;

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  assert.ok(systemAdmin.password, 'SEED_SYSTEM_ADMIN_PASSWORD is required');
  agent = request.agent(app);
  await agent.post('/api/v1/auth/login').send(systemAdmin).expect(200);
  const created = await agent
    .post('/api/v1/onboarding/schools')
    .set('Idempotency-Key', crypto.randomUUID())
    .send({ school: { name: `Configuration ${crypto.randomUUID()}` } })
    .expect(201);
  schoolId = created.body.data.school.id;
});

after(async () => {
  await prisma.$disconnect();
});

test('configuration read is private and exposes typed launch metadata', async () => {
  await prisma.featureFlag.upsert({
    where: { schoolId_key: { schoolId, key: 'parentLinks.enabled' } },
    create: {
      schoolId,
      key: 'parentLinks.enabled',
      enabled: false,
      description: 'Obsolete parent-facing capability.',
    },
    update: {},
  });
  await request(app).get(`/api/v1/onboarding/schools/${schoolId}/configuration`).expect(401);
  const response = await agent
    .get(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .expect(200);
  assert.ok(response.body.data.values.length >= 20);
  assert.ok(
    response.body.data.values.every((item) => item.valueType && typeof item.editable === 'boolean'),
  );
  assert.equal(
    response.body.data.values.find((item) => item.key === 'growth.cycle.lengthDays').editable,
    false,
  );
  const echoMinimumGrade = response.body.data.values.find(
    (item) => item.key === 'echo.participation.minimumGrade',
  );
  assert.equal(echoMinimumGrade.value, 9);
  assert.equal(echoMinimumGrade.editable, true);
  assert.equal(echoMinimumGrade.resolvedFrom, 'SCHOOL');
  assert.deepEqual(echoMinimumGrade.options, []);
  assert.equal(echoMinimumGrade.setupRequired, true);
  assert.ok(response.body.data.features.length >= 10);
  assert.equal(
    response.body.data.features.some((feature) => feature.key === 'parentLinks.enabled'),
    false,
  );
  assert.equal(
    response.body.data.features.find((feature) => feature.key === 'drop.enabled').launchReady,
    true,
  );
  assert.equal(
    response.body.data.features.find((feature) => feature.key === 'quiz.enabled').launchReady,
    true,
  );
  const schoolWallFeature = response.body.data.features.find(
    (feature) => feature.key === 'schoolWall.enabled',
  );
  assert.equal(schoolWallFeature.enabled, true);
  assert.equal(schoolWallFeature.launchReady, true);
  const sparkFeature = response.body.data.features.find(
    (feature) => feature.key === 'spark.enabled',
  );
  assert.equal(sparkFeature.enabled, true);
  assert.equal(sparkFeature.dataReady, false);
  assert.equal(sparkFeature.canEnable, true);
  assert.ok(sparkFeature.readiness.missing.length > 0);
  assert.ok(
    response.body.data.features
      .filter(
        (feature) =>
          ![
            'drop.enabled',
            'echo.enabled',
            'growth.enabled',
            'houseCup.enabled',
            'quiz.enabled',
            'schoolWall.enabled',
            'spark.enabled',
            'spark.perClass',
          ].includes(feature.key),
      )
      .every((feature) => feature.launchReady === true),
  );
});

test('typed values and launch-ready feature flags update atomically', async () => {
  await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .send({ values: [{ key: 'growth.cycle.lengthDays', value: 'fifteen' }] })
    .expect(400);

  await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .send({ values: [{ key: 'growth.weights.academic', value: 0.4 }] })
    .expect(400);
  await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .send({ values: [{ key: 'echo.participation.minimumGrade', value: 8 }] })
    .expect(409);

  const updated = await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .send({
      values: [{ key: 'moderation.wall.windowHours', value: 72 }],
    })
    .expect(200);
  const values = new Map(updated.body.data.values.map((item) => [item.key, item.value]));
  assert.equal(values.get('growth.cycle.lengthDays'), 15);
  assert.equal(values.get('growth.weights.academic'), 0.35);
  assert.equal(values.get('moderation.wall.windowHours'), 72);
  assert.equal(values.get('echo.participation.minimumGrade'), 9);

  const wallDisabled = await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .send({ features: [{ key: 'schoolWall.enabled', enabled: false }] })
    .expect(200);
  assert.equal(
    wallDisabled.body.data.features.find((feature) => feature.key === 'schoolWall.enabled').enabled,
    false,
  );
  const wallEnabled = await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .send({ features: [{ key: 'schoolWall.enabled', enabled: true }] })
    .expect(200);
  assert.equal(
    wallEnabled.body.data.features.find((feature) => feature.key === 'schoolWall.enabled').enabled,
    true,
  );
  const sparkDisabled = await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .send({ features: [{ key: 'spark.enabled', enabled: false }] })
    .expect(200);
  assert.equal(
    sparkDisabled.body.data.features.find((feature) => feature.key === 'spark.enabled').enabled,
    false,
  );
  assert.equal(
    sparkDisabled.body.data.features.find((feature) => feature.key === 'spark.perClass').enabled,
    false,
  );
  await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .send({
      features: [
        { key: 'spark.enabled', enabled: true },
        { key: 'spark.perClass', enabled: true },
      ],
    })
    .expect(200);
  const disabled = await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .send({ features: [{ key: 'growth.enabled', enabled: false }] })
    .expect(200);
  assert.equal(
    disabled.body.data.features.find((feature) => feature.key === 'growth.enabled').enabled,
    false,
  );
  const enabled = await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .send({ features: [{ key: 'growth.enabled', enabled: true }] })
    .expect(200);
  assert.equal(
    enabled.body.data.features.find((feature) => feature.key === 'growth.enabled').enabled,
    true,
  );

  const auditCount = await prisma.auditLog.count({
    where: {
      schoolId,
      metadata: { path: ['source'], equals: 'system-admin-school-configuration' },
    },
  });
  assert.ok(auditCount >= 3);
});

test('a first school override audits the saved configuration UUID', async () => {
  await prisma.configValue.deleteMany({
    where: {
      schoolId,
      scope: 'SCHOOL',
      key: 'resources.ack.reminderHours',
    },
  });

  const updated = await agent
    .patch(`/api/v1/onboarding/schools/${schoolId}/configuration`)
    .send({
      values: [{ key: 'resources.ack.reminderHours', value: 30 }],
    })
    .expect(200);
  const saved = updated.body.data.values.find(
    (value) => value.key === 'resources.ack.reminderHours',
  );
  assert.equal(saved.value, 30);
  assert.equal(saved.resolvedFrom, 'SCHOOL');

  const override = await prisma.configValue.findUnique({
    where: {
      schoolId_scope_key: {
        schoolId,
        scope: 'SCHOOL',
        key: 'resources.ack.reminderHours',
      },
    },
  });
  const audit = await prisma.auditLog.findFirst({
    where: {
      schoolId,
      entityType: 'ConfigValue',
      entityId: override.id,
    },
    orderBy: { createdAt: 'desc' },
  });
  assert.ok(audit);
  assert.equal(audit.after.key, 'resources.ack.reminderHours');
});
