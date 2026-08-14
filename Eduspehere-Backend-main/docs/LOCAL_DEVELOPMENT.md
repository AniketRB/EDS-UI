# Backend local development and testing

This guide creates an isolated EduSphere backend environment on a developer
machine. It does not require access to any shared or production service.

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- PostgreSQL 16 (local installation or Docker)
- Redis 7 when running queues, workers, or Redis-backed rate limiting
- A local SMTP catcher such as Mailpit when testing email delivery

Docker is optional, but the examples below use it for repeatable infrastructure.

## 1. Configure the environment

From the backend repository:

```bash
npm ci
cp .env.example .env
```

The checked-in `.env.example` contains every environment variable read by the
backend and safe sample values for local development. Never commit `.env`.

At minimum, review these values:

- `DATABASE_URL`
- `JWT_ACCESS_TOKEN_SECRET`
- `JWT_REFRESH_TOKEN_SECRET`
- `DROP_RATE_LIMIT_SECRET`
- `SEED_SYSTEM_ADMIN_PASSWORD`
- `CORS_DEV_USER`

Generate independent secrets for anything beyond disposable local development.
External integrations use obvious placeholders and remain unavailable until
valid development credentials or compatible local emulators are configured.

## 2. Start local infrastructure

Start the application database:

```bash
docker run --name edusphere-postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=edusphere \
  -p 127.0.0.1:5432:5432 \
  -d postgres:16-alpine
```

Start Redis if queue-backed workflows or the worker will be exercised:

```bash
docker run --name edusphere-redis \
  -p 127.0.0.1:6379:6379 \
  -d redis:7-alpine
```

Start Mailpit if email delivery will be exercised:

```bash
docker run --name edusphere-mailpit \
  -p 127.0.0.1:1025:1025 \
  -p 127.0.0.1:8025:8025 \
  -d axllent/mailpit
```

Mailpit receives SMTP on port `1025` and exposes its inbox at
`http://localhost:8025`.

If a named container already exists, use `docker start <container-name>` instead
of creating it again.

## 3. Prepare and seed the database

```bash
npx prisma validate
npx prisma migrate deploy
npm run generate
npm run seed
```

The seed is idempotent. With the sample environment, the local SystemAdmin is:

- Email: `system.admin@edusphere.local`
- Password: the value configured in `SEED_SYSTEM_ADMIN_PASSWORD`

These credentials are for disposable local development only.

## 4. Run the application

Start the API with automatic restart:

```bash
npm run dev
```

The default API base URL is `http://localhost:3000/api/v1`.

In another terminal, start the worker when Redis and SMTP are available:

```bash
npm run dev-worker
```

The school and student dashboards can run without the worker, but queued email
and automation jobs will not be processed.

## 5. Run automated verification

Unit and contract tests do not require PostgreSQL:

```bash
npm test
```

Integration tests intentionally require a separate database on
`127.0.0.1:55432`. This guard prevents accidental execution against the normal
development or a shared database.

```bash
docker run --rm --name edusphere-test-postgres \
  -e POSTGRES_USER=edusphere \
  -e POSTGRES_PASSWORD=local-test-only \
  -e POSTGRES_DB=edusphere_test \
  -p 127.0.0.1:55432:5432 \
  -d postgres:16-alpine

export DATABASE_URL='postgresql://edusphere:local-test-only@127.0.0.1:55432/edusphere_test?schema=public'
export SEED_SYSTEM_ADMIN_PASSWORD='replace-with-a-strong-test-password'

npx prisma migrate deploy
npm run seed
npm run test:integration
```

Run the remaining release checks:

```bash
npx prisma validate
npx prettier --check .
npm audit --omit=dev
git diff --check
```

## 6. Run the complete local stack

Use separate terminals and start components in this order:

1. PostgreSQL, then Redis and Mailpit if required.
2. Backend API: `npm run dev` on port `3000`.
3. Backend worker: `npm run dev-worker`.
4. School dashboard: `npm run dev` on port `5173`.
5. Student dashboard: `npm run dev` on port `5174`.

Backend CORS must include both dashboard origins:

```dotenv
CORS_DEV_USER=http://localhost:5173,http://localhost:5174
CORS_DEV_ORIGIN_USER=http://localhost:5173
CORS_DEV_ORIGIN_STUDENT=http://localhost:5174
```

Use the same host spelling across services. Mixing `localhost` and `127.0.0.1`
can prevent refresh cookies from behaving as expected.

## Troubleshooting

- **Prisma cannot connect:** confirm PostgreSQL is running and `DATABASE_URL`
  points to port `5432` for development or `55432` for integration tests.
- **CORS or refresh-cookie errors:** confirm the browser origin is present in
  `CORS_DEV_USER` and restart the backend after changing `.env`.
- **Jobs remain queued:** start Redis and `npm run dev-worker`.
- **Email does not arrive:** confirm Mailpit is running and check
  `http://localhost:8025`.
- **Changed Prisma schema is not reflected:** create a forward-only migration
  with `npx prisma migrate dev --name descriptive_change` and regenerate the
  client. Do not use `prisma db push` as a deployment substitute.
