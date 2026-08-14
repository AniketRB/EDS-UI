# EduSphere

EduSphere is a multi-tenant school platform with three local applications:

- Express, PostgreSQL, and Prisma backend
- School administration dashboard
- Student learning and growth portal

## Local development

Install PostgreSQL and Node.js 20 or newer. Copy each project's
`.env.example` to `.env`, then run the workspace launcher on Windows:

```powershell
.\Run-EduSphere.cmd
```

Local addresses:

- Backend API: `http://localhost:3000/api/v1`
- School dashboard: `http://localhost:5173`
- Student portal: `http://localhost:5174`

Refer to each project's README and local-development guide for database
migrations, seeds, tests, and optional infrastructure.

Local `.env` files, demo credentials, logs, dependencies, builds, and UI
snapshots are intentionally excluded from Git.
