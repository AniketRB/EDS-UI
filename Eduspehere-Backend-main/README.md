# EduSphere Backend

EduSphere is a multi-tenant school platform. This service is the authoritative
boundary for tenant isolation, identity, role and permission checks, progressive
school setup, and the product workflows documented in the repository-level
requirements.

The backend is an Express 4 JavaScript ESM application backed by PostgreSQL and
Prisma. The codebase was adapted from a BIT starter; inherited BIT routes are
intentionally not mounted in the EduSphere API until they have explicit tenant
scope, validation, authorization, and safe response projections.

## Current API boundary

All routes are rooted at `/api/v1`.

- `/auth/login`, `/auth/refresh-token`, `/auth/me`, `/auth/logout`
- `/auth/change-password` for enforced first-login credential replacement
- `/auth/recovery-email`, `/auth/forgot-password`, and `/auth/reset-password` for optional verified-email student recovery
- `/onboarding/schools` for authenticated SystemAdmin tenant provisioning
- `/onboarding/schools/:schoolId` for the progressive school workspace
- `/onboarding/schools/:schoolId/status` for audited status transitions
- `/onboarding/schools/:schoolId/users` for idempotent principal/admin invitations
- `/onboarding/schools/:schoolId/academic-setup` for explicit academic commands
- `/onboarding/schools/:schoolId/configuration` for typed, audited configuration
- `/school/context` for canonical tenant identity, school, permissions, and feature metadata
- `/school/users` for policy-limited staff invitations and the school directory
- `/school/students/import` for manual, CSV, and Excel-backed roster creation
- `/school/students/credentials/issue` and `/school/students/:studentUserId/credentials/rotate` for one-time school-issued credentials
- `/school/students/:studentUserId/profile` for tenant- and relationship-scoped staff student profiles
- `/school/profile`, `/school/academic-setup`, and `/school/configuration` for tenant-owned setup
- `/public/drop/:schoolSlug` and `/school/drop` for the anonymous/audited Drop workflow

The canonical contract is [docs/api/edusphere-openapi.yaml](docs/api/edusphere-openapi.yaml).
Implementation coverage and intentionally deferred work are tracked in
[docs/EDUSPHERE_REQUIREMENT_TRACEABILITY.md](docs/EDUSPHERE_REQUIREMENT_TRACEABILITY.md).
The offline-first student account workflow is documented in
[STUDENT_IDENTITY_LIFECYCLE.md](STUDENT_IDENTITY_LIFECYCLE.md).

There is no public registration endpoint. School users are issued by an
authorized school-management workflow. Refresh tokens are HttpOnly cookies,
rotated on use, stored as full-token SHA-256 digests, and bound to a revocable
server session.

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- PostgreSQL 16 recommended
- Redis only when queue, distributed rate-limit, or worker features are enabled

Firebase/push delivery is not part of the active runtime. It can be introduced
only with an explicit tenant-safe notification adapter and tests; the permanent
in-app notification model does not depend on it.

## Local setup

The complete reproducible setup, optional infrastructure, full-stack startup
order, integration-test database, and troubleshooting notes are documented in
[docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md).

For the normal application setup:

1. Install dependencies and create the local environment.

   ```bash
   npm ci
   cp .env.example .env
   ```

2. Apply migrations, generate the Prisma client, and seed the local platform.

   ```bash
   npx prisma validate
   npx prisma migrate deploy
   npm run generate
   npm run seed
   ```

   The seed is idempotent. In production, `SEED_SHARED_PASSWORD` (or the
   backward-compatible `SEED_SYSTEM_ADMIN_PASSWORD`) is mandatory. Passwords
   are never printed by the platform-only seed.

   To create the complete Ballarpur Public School demonstration dataset, use
   the separately documented seed command:

   ```bash
   SEED_SHARED_PASSWORD='replace-with-a-strong-shared-password' npm run seed:ballarpur
   ```

   See [docs/BALLARPUR_SEED.md](docs/BALLARPUR_SEED.md) for all accounts and
   generated academic relationships.

3. Start the API.

   ```bash
   npm run dev
   ```

   Start the email worker separately when Redis and SMTP are configured:

   ```bash
   npm run dev-worker
   ```

The school and student dashboards should use the API origin that owns the
`/api/v1` prefix and send credentials for cookie-based refresh.

## Migrations

The directory `prisma/migrations/20260712000000_edusphere_initial` is a clean
EduSphere baseline, not a transformation of an unknown BIT database.

For a new empty database:

```bash
npx prisma migrate deploy
```

For schema work, create a new forward-only migration. Do not edit an already
deployed migration and do not use `prisma db push` as a deployment substitute.

```bash
npx prisma migrate dev --name descriptive_change_name
```

Before applying any migration to an existing environment, take a backup and
verify that the environment is an EduSphere database.

## Tests and verification

Unit tests do not require a database:

```bash
npm test
```

Integration tests deliberately refuse to run unless `DATABASE_URL` contains
the isolated local test endpoint `127.0.0.1:55432` and a seed password is
provided. Start a disposable PostgreSQL instance, migrate, seed, then test:

```bash
docker run --rm --name edusphere-test-postgres \
  -e POSTGRES_USER=edusphere \
  -e POSTGRES_PASSWORD=local-test-only \
  -e POSTGRES_DB=edusphere_test \
  -p 127.0.0.1:55432:5432 \
  -d postgres:16-alpine

export DATABASE_URL='postgresql://edusphere:local-test-only@127.0.0.1:55432/edusphere_test?schema=public'
export SEED_SYSTEM_ADMIN_PASSWORD='use-a-strong-test-password'

npx prisma migrate deploy
npm run seed
npm run test:integration
```

Additional release checks:

```bash
npx prisma validate
npx prisma generate
npx prettier --check .
git diff --check
npm audit --omit=dev
```

An audit finding is not automatically safe to fix with a major-version or
`--force` upgrade. Review direct dependency changes, then rerun the complete
test suite.

## Security invariants

- Tenant identity comes from the authenticated user/session or a verified
  public school slug; request bodies never grant tenant authority.
- `SYSTEM_ADMIN` is platform-only. It cannot be self-registered.
- Every authenticated request rechecks the user, session, and school status.
- Access tokens are not accepted through query strings.
- Refresh tokens are not accepted in JSON bodies and are never returned in JSON.
- Provisioning is transactional, audited, and requires `Idempotency-Key`.
- Password hashes and temporary credentials are never returned by APIs.
- Generic inherited CRUD and feature routes remain unmounted.
- Students must never receive peer growth scores, ranks, or low-performer labels.
- The Drop must not persist or log person, IP, session, or device identifiers.

## Project layout

```text
prisma/
  schema.prisma                 Canonical relational model
  migrations/                   Forward-only SQL migrations
  seed.js                       Platform seed
src/
  config/edusphere/             Typed configuration registry
  controllers/v1/               HTTP adapters
  domain/                       Pure domain helpers
  middlewares/                  Authentication, authorization, validation
  routes/v1/                    Mounted versioned API boundary
  schema/edusphere/             Zod request contracts
  services/v1/                  Transactional application services
  tests/unit/                   Pure/contract tests
  tests/integration/            Isolated PostgreSQL API tests
docs/
  api/edusphere-openapi.yaml    OpenAPI 3 contract
  EDUSPHERE_REQUIREMENT_TRACEABILITY.md
```

## Optional infrastructure

Redis, queues, email, object storage, and scheduled workers are
enabled only for workflows that need them. Tests for core identity and tenant
provisioning must not open those external connections. Credential-delivery jobs
must be retry-safe and must not cause duplicate credential emails.

## Source-of-truth order

When documents disagree, use the precedence recorded in the traceability
matrix: final requirements and the user mission first, then the world model and
compatible PRD details. Legacy BIT college, placement, reward-wallet,
leaderboard, and deletable-notification behavior is not part of EduSphere.
