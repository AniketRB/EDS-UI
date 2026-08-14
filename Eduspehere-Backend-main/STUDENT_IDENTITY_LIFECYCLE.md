# Student identity lifecycle

## Day-one workflow

1. A Principal or School Admin imports students one at a time or in an atomic batch. Every row requires a name and a current class section; admission and roll numbers are optional. Duplicate names are valid.
2. EduSphere creates a permanent, name-independent `studentCode`. Class, section, and roll number remain enrollment data and may change without changing the account identity.
3. An authorised user selects roster entries with `NOT_ISSUED` status and generates credentials. The permanent username and temporary passphrase are returned once with `Cache-Control: no-store`; they are not emailed or stored as plain text.
4. The school privately gives each student a printed credential slip. The student must replace the temporary passphrase on first login.
5. After first login, the student may verify a private email for self-service recovery. This is optional.

## Credential format

- Username: `SCHOOL-WORD-1234`, globally unique and stable for the life of the account.
- Student code: `SCHOOL-8HEX`, independent of name and enrollment.
- Temporary passphrase: four distinct readable words plus two digits. Only its bcrypt hash is stored.
- Permanent passwords accept memorable phrases from 15 to 256 characters and do not impose brittle character-composition rules.

## Recovery order

1. An authorised school user may rotate a password at any time, even when a verified email exists. Rotation preserves the username, revokes active sessions, invalidates reset tokens, requires a reason, and writes an audit record.
2. A student with a verified recovery email may request a one-hour reset link by username. Public responses do not reveal whether the username or email exists.
3. A student without verified email returns to the authorised school process.

## Import contract

The school dashboard generates a prefilled `.xlsx` template after the user selects a current class/section and row count. It also accepts `.csv`. Canonical columns are:

```text
student_name,admission_number,roll_number,class_section_id
```

Imports are limited to 500 rows and are atomic. The API rejects duplicate admission numbers, duplicate roll numbers within the same class, inactive/foreign classes, and existing identifier conflicts. A failed row creates no students from that batch.

## Deployment

Apply `prisma/migrations/20260720090000_student_identity_lifecycle`. It adds usernames, recovery tokens, and permanent student codes. Existing students receive deterministic stable usernames and codes while retaining their current password hashes.

Configure the student dashboard URL and the existing Redis/SMTP worker for verification and reset links:

```dotenv
EDUSPHERE_STUDENT_DASHBOARD_URL=https://students.example.edu
REDIS_URL=redis://redis:6379
SMTP_HOST=smtp.example.edu
SMTP_PORT=587
SMTP_FROM_EMAIL=support@example.edu
```

Credential issue and manual rotation do not depend on email or Redis.
