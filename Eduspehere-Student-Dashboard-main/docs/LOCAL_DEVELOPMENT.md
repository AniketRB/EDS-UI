# Student dashboard local development and testing

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- The EduSphere backend running at `http://localhost:3000`
- A migrated, seeded backend with a configured school and issued student account

Follow the backend repository's `docs/LOCAL_DEVELOPMENT.md` first when setting
up the complete stack.

## Configure and start

```bash
npm ci
cp .env.example .env
npm run dev
```

Vite serves the student dashboard at `http://localhost:5174`.

The local environment contains:

```dotenv
VITE_BASE_DEV_API_URL=http://localhost:3000/api/v1
VITE_BASE_PROD_API_URL=https://api.example.com/api/v1
VITE_ENV=development
VITE_SCHOOL_APP_URL=http://localhost:5173
```

Only variables prefixed with `VITE_` are available in browser code. Never put
server secrets in the dashboard environment.

The backend must allow `http://localhost:5174` in `CORS_DEV_USER`. Keep the API
and browser host spelling consistent so refresh cookies work correctly.

## Prepare a student account

1. Seed the backend and sign in to the school dashboard as SystemAdmin.
2. Create or select a school and complete its required academic setup.
3. Add a student manually or through a roster import.
4. Issue or rotate the student's temporary credentials.
5. Sign in using the student's email, temporary password, and school slug.
6. Complete the required first-login password change.

Verified-email recovery is optional and requires working local SMTP delivery.

## Automated checks

```bash
npm test
npm run test:mvp-harness
npm run lint
npm run build
```

Focused commands are available for authentication, safe content, school
context, and quiz contracts:

```bash
npm run test:auth-session
npm run test:auth-password
npm run test:safe-content
npm run test:school-context
npm run test:quiz
```

For a production-bundle smoke test:

```bash
npm run build
npm run preview
```

## Manual smoke-test sequence

1. Verify login validation, password visibility, and invalid-school handling.
2. Sign in with a school-issued student account and complete first-login change.
3. Visit Home, Growth, Spark, Echo, School Wall, Quizzes, Resources, Updates,
   and The Drop.
4. Exercise tabs, filters, selects, checkboxes, acknowledgement controls, form
   validation, and refresh actions.
5. Confirm unavailable features render a safe gated state.
6. Confirm browser developer tools show no uncaught errors or failed API calls.
7. Sign out and confirm protected routes return to login.

## Troubleshooting

- **Network error:** verify the backend is on port `3000` and the development API
  URL includes `/api/v1`.
- **CORS or refresh failure:** add `http://localhost:5174` to backend
  `CORS_DEV_USER`, then restart the backend.
- **School context is rejected:** confirm the account belongs to the requested
  school, is active, and has student kind.
- **A feature is unavailable:** availability requires the school's feature flag,
  the student's permission, and a mounted backend capability.
- **Stale PWA behavior:** unregister the local service worker and clear site data
  before repeating the test.

