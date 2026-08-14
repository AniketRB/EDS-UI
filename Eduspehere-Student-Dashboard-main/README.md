# EduSphere — Student Portal

Tenant-aware student web app for EduSphere. The day-one MVP centers the product's core student loop: Growth, Spark, Echo, the moderated School Wall, learning resources, quizzes, notifications, and the anonymous Drop channel.

## Active capabilities

- School-scoped login with `email`, `password`, and `schoolSlug`.
- HttpOnly refresh-cookie flow with only the normalized access token and minimal student session stored in `sessionStorage`.
- Forced password replacement before protected student data can be requested.
- `GET /school/context` as the sole source for school branding, student identity, roles, permissions, feature flags, and configuration.
- Tenant, user, and `STUDENT` kind verification before the authenticated shell renders.
- Own-only Growth timeline with no rankings or peer comparisons.
- Daily Spark participation and named Echo reflection workflows.
- Read-only, moderated public School Wall reached from the authenticated student shell.
- Authenticated notification inbox with supported category, read-state, and urgency filters; mark-read, acknowledge, and mark-all-read actions; and no delete action.
- Current-class quiz lifecycle with Pending, Attempted, and Missed views; one logical attempt; instant private auto-score; and a server-controlled post-deadline answer-key review.
- Student-assigned resources with acknowledgement and homework submission where required.
- Public school-slug Drop routes for anonymous category-based submission, safe receipt lookup, and addressed public updates.
- Session-scoped, per-school Drop rate-limit tokens sent only as `X-Drop-Device-Token`; anonymous message bodies and receipt IDs are not persisted by the UI.
- MVP navigation is allowlisted to Home, Growth, Spark, Echo, School Wall, Quizzes, Resources, Updates, and The Drop. Public Wall and Drop URLs remain independently school-scoped and backend-gated.
- Accessible unavailable states for known stale dashboard URLs.
- Installable PWA shell.

Extended profiles, portfolios, achievement submission, resume export, surveys, rewards, leaderboards, and parent-facing experiences are not mounted in the day-one student MVP. Their existing code and backend contracts remain dormant for later product decisions.

## Stack

| Layer | Library |
| --- | --- |
| UI | React 18 + Tailwind CSS |
| Build | Vite 6 |
| State | Redux Toolkit |
| Server state | TanStack Query v5 |
| Forms | React Hook Form + Zod |
| Routing | React Router v7 |

## Project structure

```text
src/
├── api/          # Authenticated helpers and isolated public Drop client
├── components/   # Active shell, auth, and UI primitives
├── contexts/     # Validated school-context provider
├── hooks/        # Auth and school-context hooks
├── layouts/      # Landing, auth, and dashboard shells
├── pages/        # Landing, login, dashboard, notifications, and public Drop
├── routes/       # Active routes plus known stale-URL guards
├── schemas/      # Login, password-change, and Drop validation
├── store/        # Minimal authentication state
└── utils/        # Auth, context, content, API, and navigation utilities
```

## Environment

```bash
cp .env.example .env
```

Refresh cookies require the backend CORS and cookie settings to allow the deployed student origin.

See [docs/LOCAL_DEVELOPMENT.md](docs/LOCAL_DEVELOPMENT.md) for complete
full-stack prerequisites, student account preparation, automated checks, manual
smoke testing, and troubleshooting.

## Commands

```bash
npm ci
npm run dev                 # http://localhost:5174
npm test                    # all focused security and contract tests
npm run test:mvp-harness    # cross-layer capability, transport, route, guard, and scope checks
npm run test:quiz           # student quiz projections, key lock, and exact submission body
npm run test:school-context # context normalization and feature gates
npm run lint
npm run build
npm run preview
```

Do not add a feature to navigation merely because a flag exists. A feature-backed capability becomes visible only when its school flag is enabled and launch-ready, the student has the required permission, and its audited student API is explicitly marked as mounted. Notifications are permission-gated because their current backend contract has no tenant feature flag. Public Drop availability is resolved independently by `/public/drop/:schoolSlug/categories`.

The MVP harness reads the real frontend and backend route graphs and runs representative logic through production normalizers and request builders. It is intentionally database-free, so it complements rather than replaces the isolated-database integration suite.
