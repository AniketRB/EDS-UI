# EduSphere developer guide

Start with [README.md](README.md) for local setup, migrations, seed, tests,
security invariants, and worker configuration.

Before implementing a workflow:

1. Find its row in
   [docs/EDUSPHERE_REQUIREMENT_TRACEABILITY.md](docs/EDUSPHERE_REQUIREMENT_TRACEABILITY.md).
2. Derive tenant identity from the authenticated session or a verified public
   school slug. Never accept authority-bearing `schoolId`, actor, student,
   teacher, or moderator IDs from a command body.
3. Add a strict Zod contract under `src/schema/edusphere`.
4. Put multi-write behavior and audit writes in a transaction-backed service.
5. Return an explicit safe projection; never spread Prisma records containing
   credentials or unrelated tenant relations.
6. Add same-tenant success, cross-tenant denial, role-escalation denial,
   idempotent retry, and failure-path tests.
7. Add the mounted route to OpenAPI only after the route exists.

Inherited BIT controllers, routes, and services are not implementation
precedent. They remain unmounted while useful infrastructure is progressively
replaced with explicit EduSphere boundaries.
