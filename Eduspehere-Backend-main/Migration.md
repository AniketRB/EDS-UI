# EduSphere migration policy

EduSphere starts from the forward-only migrations under `prisma/migrations`.
They target a clean EduSphere PostgreSQL database and are not a transformation
of an unknown BIT database.

Use the migration and backup instructions in [README.md](README.md). Never run
`migrate reset`, `db push`, or destructive SQL against a shared or production
database. Any future legacy-data import requires a separately inspected source,
mapping specification, dry run, reconciliation report, and rollback plan.
