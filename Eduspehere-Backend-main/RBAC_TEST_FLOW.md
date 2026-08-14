# EduSphere RBAC test flow

Current invitation policy:

| Actor             | May invite                                                   |
| ----------------- | ------------------------------------------------------------ |
| SystemAdmin       | Principal, School Admin through a selected onboarding school |
| Principal         | School Admin, Teacher, Student in the actor's own school     |
| School Admin      | Teacher, Student in the actor's own school                   |
| Teacher / Student | Nobody                                                       |

The server derives the actor and tenant from the canonical session, refreshes
effective roles/permissions from the database on authenticated requests, checks
active role windows and overrides, and rejects privilege escalation even when a
request schema can represent the attempted kind.

Run `npm test` and `npm run test:integration`. The tenant suite covers wrong
kind, stale/tampered token tenant claims, cross-tenant lists, profile-field
injection, case-normalized identifiers, first-login gating, and safe projections.

Future role customization must add tests proving that feature flags never grant
permission and that relationship-scoped operations reject an unrelated class,
student, subject, or teacher.
