# EduSphere School Dashboard

The school dashboard is the tenant-aware administration application for
EduSphere SystemAdmins, school principals, and authorized staff.

## Capabilities

- Platform school provisioning and progressive onboarding
- School profile, academic structure, configuration, and lifecycle management
- Tenant-scoped staff invitations, directory, and role-based access control
- Student roster entry, CSV/Excel import, and credential issuance
- Complete student profiles for principals, school admins, and mapped teachers,
  with contact, observation, academic, and safeguarding sections scoped by role
- Growth, Echo, School Wall, announcements, notices, resources, quizzes, and
  operational workspaces gated by role, permission, and school configuration
- PWA-ready React application with protected routes and cookie-based refresh

## Stack

- React 18 and Vite 6
- React Router 7
- Redux Toolkit and TanStack Query
- React Hook Form and Zod
- Tailwind CSS and Radix UI primitives

## Local development

See [docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md) for the complete
backend prerequisite, environment, startup, testing, smoke-test, and
troubleshooting workflow.

All screens must follow the
[UI composition and progressive-disclosure rules](docs/UI_COMPOSITION_RULES.md).
These rules implement the canonical `UX-1` through `UX-9` world-model
invariants.

Quick start:

```bash
npm ci
cp .env.example .env
npm run dev
```

The development server uses `http://localhost:5173`.

## Verification

```bash
npm test
npm run lint
npm run build
```

Do not commit `.env` files or expose server credentials through `VITE_`
variables. UI authorization is defensive; the backend remains authoritative
for tenant isolation, permissions, and feature availability.
