import crypto from 'node:crypto';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { prisma } from '@/config/app.config.js';
import authRoutes from '@/routes/v1/auth.routes.js';
import { hashPassword } from '@/utils/helpers/app.helpers.js';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/v1/auth', authRoutes);

const email = `login-lock-${crypto.randomUUID()}@edusphere.local`;
const password = 'Correct-Password7!';

before(async () => {
  assert.ok(
    process.env.DATABASE_URL?.includes('127.0.0.1:55432'),
    'Integration tests require the isolated local database',
  );
  await prisma.user.create({
    data: {
      kind: 'SYSTEM_ADMIN',
      email,
      normalizedEmail: email,
      fullName: 'Login Lock Test',
      passwordHash: hashPassword(password),
      status: 'ACTIVE',
    },
  });
});

after(async () => {
  await prisma.$disconnect();
});

test('repeated account failures lock login and success after expiry resets the counter', async () => {
  for (let attempt = 1; attempt < 5; attempt += 1) {
    await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'Wrong-Password7!' })
      .expect(401);
  }
  await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: 'Wrong-Password7!' })
    .expect(429);

  const locked = await prisma.loginAttempt.findFirst({ where: { schoolId: null, email } });
  assert.equal(locked.attemptCount, 5);
  assert.ok(locked.lockedUntil > new Date());

  await request(app).post('/api/v1/auth/login').send({ email, password }).expect(429);

  await prisma.loginAttempt.update({
    where: { id: locked.id },
    data: {
      lockedUntil: new Date(Date.now() - 1000),
      firstAttemptAt: new Date(Date.now() - 16 * 60 * 1000),
    },
  });
  await request(app).post('/api/v1/auth/login').send({ email, password }).expect(200);

  const reset = await prisma.loginAttempt.findUnique({ where: { id: locked.id } });
  assert.equal(reset.attemptCount, 0);
  assert.equal(reset.lockedUntil, null);
});
