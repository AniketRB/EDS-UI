# Ballarpur Public School seed

The Ballarpur seed creates a complete, repeatable school dataset for local,
staging, or explicitly approved demonstration environments. It never deletes
existing records. Re-running it updates the named seed records and keeps their
relationships idempotent.

## Run

Apply migrations first, then provide one shared password:

```bash
npx prisma migrate deploy
SEED_SHARED_PASSWORD='replace-with-a-strong-shared-password' npm run seed:ballarpur
```

`SEED_SHARED_PASSWORD` is mandatory in every environment. Keep the value in a
local `.env` file or provide it only for the seed command; never commit it.

## Dataset

- Ballarpur Public School, active CBSE day school
- Academic year 2026-2027 with two terms
- Grades 8, 9, and 10
- Sections A, B, and C for every grade (nine class sections)
- English, Hindi, Mathematics, Science, Social Science, Computer Science, and
  Physical Education
- Two System Admins
- At least two School Admins, preserving existing active School Admin accounts
- Two Principals
- Five Teachers
- Ten Students with current class enrolments
- One Class Teacher for every class section
- One primary subject-teacher mapping for every class subject
- Growth, Spark, Echo, Drop, Quiz, Class Wall, and School Wall enabled

All accounts use the value supplied through `SEED_SHARED_PASSWORD`.

### System Admins

- `system.admin@edusphere.local`
- `system.admin2@edusphere.local`

### Principals

- `principal.one@ballarpur.edusphere.local`
- `principal.two@ballarpur.edusphere.local`

### School Admin seed identities

The script creates as many of these accounts as needed to bring the school to
two active School Admins. Existing active School Admins count toward that total.

- `school.admin.one@ballarpur.edusphere.local`
- `school.admin.two@ballarpur.edusphere.local`

### Teachers

- `teacher.english@ballarpur.edusphere.local`
- `teacher.mathematics@ballarpur.edusphere.local`
- `teacher.science@ballarpur.edusphere.local`
- `teacher.social-science@ballarpur.edusphere.local`
- `teacher.activities@ballarpur.edusphere.local`

### Students

Students sign in with these usernames and the shared seed password:

- `BPS-STU-0001`
- `BPS-STU-0002`
- `BPS-STU-0003`
- `BPS-STU-0004`
- `BPS-STU-0005`
- `BPS-STU-0006`
- `BPS-STU-0007`
- `BPS-STU-0008`
- `BPS-STU-0009`
- `BPS-STU-0010`

The corresponding mock recovery/contact emails remain
`student01@ballarpur.edusphere.local` through
`student10@ballarpur.edusphere.local`.

The script prints a count summary and the complete account list, but never the
password value, after it finishes. On a database that already contains Ballarpur Public School, it adds
or updates only these deterministic seed identities and academic records; it
does not remove unrelated school data.
