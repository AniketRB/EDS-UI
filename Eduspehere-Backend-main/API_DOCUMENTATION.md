# EduSphere API documentation

The executable API contract is [docs/api/edusphere-openapi.yaml](docs/api/edusphere-openapi.yaml).
It lists only routes mounted by `src/routes/v1/index.js` and is checked by
`src/tests/unit/openapi.test.js`.

There is no public registration, generic master-data CRUD, generic feature CRUD,
legacy BIT user/student API, test route, or live-presence socket in the active
EduSphere runtime.

Use the OpenAPI contract for request/response schemas and
[docs/EDUSPHERE_REQUIREMENT_TRACEABILITY.md](docs/EDUSPHERE_REQUIREMENT_TRACEABILITY.md)
for implementation status. A schema/model existing in Prisma does not imply
that a corresponding route is available.
