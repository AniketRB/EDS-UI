# School dashboard local development and testing

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- The EduSphere backend running at `http://localhost:3000`
- A migrated and seeded local backend database

Follow the backend repository's `docs/LOCAL_DEVELOPMENT.md` first when setting
up the complete stack.

## Configure and start

```bash
npm ci
cp .env.example .env
npm run dev
```

Vite serves the school dashboard at `http://localhost:5173`.

The local environment should contain:

```dotenv
VITE_DEV_API_URL=http://localhost:3000/api/v1
VITE_PROD_API_URL=https://api.example.com/api/v1
VITE_ENV=development
VITE_STUDENT_PORTAL_URL=http://localhost:5174
```

Only variables prefixed with `VITE_` are available in browser code. Never place
server secrets or privileged API keys in a dashboard environment file.

The backend must allow `http://localhost:5173` in `CORS_DEV_USER`. Keep the API
and browser host spelling consistent so cookie-based refresh works correctly.

## Sign in locally

After running the backend seed, use the configured SystemAdmin account:

- Email: `system.admin@edusphere.local`
- Password: the backend's `SEED_SYSTEM_ADMIN_PASSWORD`

Create and configure a school from the SystemAdmin workspace before testing
tenant principal, staff, roster, or student-facing workflows.

## Automated checks

```bash
npm test
npm run lint
npm run build
```

For a production-bundle smoke test:

```bash
npm run build
npm run preview
```

The preview server prints its selected local URL. It still uses values embedded
at build time, so verify `.env` before building.

## Manual smoke-test sequence

1. Sign in as SystemAdmin.
2. Search and filter schools, open a school workspace, and verify pagination.
3. Exercise school profile, academic setup, configuration, and invitation
   validation without submitting destructive changes.
4. Enter a tenant workspace and verify role-gated navigation.
5. Exercise user filters, roster entry/import modes, class selectors, dialogs,
   tabs, checkboxes, switches, and form validation.
6. Confirm browser developer tools show no uncaught errors or failed API calls.
7. Sign out and confirm protected routes return to login.

## Troubleshooting

- **Network error:** verify the backend is running on port `3000` and
  `VITE_DEV_API_URL` includes `/api/v1`.
- **CORS or refresh failure:** add `http://localhost:5173` to backend
  `CORS_DEV_USER`, then restart the backend.
- **Environment change has no effect:** restart Vite; environment values are
  loaded when the development server starts.
- **Tenant pages are unavailable:** seed the backend, create a school, and
  ensure its status and feature configuration permit the requested workflow.

