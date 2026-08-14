# Academic Session Tracking — Design Document

## Why This Exists

The original schema stores a student's current semester as a single field on `studentinfo.semester_id`.
When a student advances from Sem 3 to Sem 4, that field is overwritten — the fact that they were
ever in Sem 3 is lost. This makes it impossible to:

- Show a student their Sem 3 subjects for notes/PYQ lookup
- Track marks or attendance historically across semesters
- Know which academic session (Odd 2024-25, Even 2025-26) any piece of data belongs to
- Build time-bound features like bus passes, ID cards, fee payments, and exam timetables

The fix is to make **enrollment a first-class entity** — a separate record that describes where a
student is at a given point in time, rather than overwriting their current state in place.

---

## Core Concept

```
Student (who they are — permanent)
  └── Enrollment (where they are — one per session)
        ├── which session  (Odd Sem 2024-25)
        ├── which semester (Sem 5 of the curriculum)
        ├── which course + branch
        └── status         (ACTIVE / COMPLETED / DETAINED / ALUMNI)
```

`studentinfo` stays lean and describes identity.
`studentenrollmentinfo` describes academic state — current and historical.

---

## Schema

### `academicsessioninfo` — the session master table

One row per academic term. Only one row has `is_active = true` at any time.

```prisma
model academicsessioninfo {
  session_id    Int       @id @default(autoincrement())
  session_name  String    // "Odd Semester 2024-25", "Even Semester 2024-25"
  academic_year String    // "2024-25"
  start_date    DateTime
  end_date      DateTime
  is_active     Boolean   @default(false)
  created_at    DateTime  @default(now())
  updated_at    DateTime  @updatedAt

  subjectmappinginfo    subjectmappinginfo[]
  studentenrollmentinfo studentenrollmentinfo[]
}
```

**Rules:**

- Only one session can have `is_active = true` at a time. Enforce this at the service layer
  when activating a new session — deactivate all others first.
- `session_name` is a display string. `academic_year` is the grouping key for annual reports.
- `start_date` / `end_date` drive time-bound features (bus pass expiry, ID card validity, etc.).

---

### `studentenrollmentinfo` — one row per student per session

```prisma
model studentenrollmentinfo {
  enrollment_id Int              @id @default(autoincrement())
  student_id    Int
  session_id    Int
  semester_id   Int              // which semester of the curriculum (Sem 1–8)
  course_id     Int
  branch_id     Int
  status        EnrollmentStatus @default(ACTIVE)
  created_at    DateTime         @default(now())
  updated_at    DateTime         @updatedAt

  studentinfo       studentinfo         @relation(fields: [student_id], references: [student_id])
  sessioninfo       academicsessioninfo @relation(fields: [session_id], references: [session_id])
  semesterinfo      semesterinfo        @relation(fields: [semester_id], references: [semester_id])
  courseinfo        courseinfo          @relation(fields: [course_id], references: [course_id])
  branchinfo        branchinfo          @relation(fields: [branch_id], references: [branch_id])

  @@unique([student_id, session_id])  // one enrollment per student per session
  @@index([session_id])
  @@index([student_id])
}

enum EnrollmentStatus {
  ACTIVE      // currently enrolled this session
  COMPLETED   // passed, moved to next semester
  DETAINED    // failed, repeating this semester next session
  ALUMNI      // graduated
}
```

---

### Update `subjectmappinginfo`

Replace the freeform `session String?` with a proper FK:

```prisma
model subjectmappinginfo {
  mapping_id  Int    @id @default(autoincrement())
  subject_id  Int
  branch_id   Int
  course_id   Int
  semester_id Int
  session_id  Int?   // nullable — some mappings are evergreen (not session-specific)
  ...

  sessioninfo academicsessioninfo? @relation(fields: [session_id], references: [session_id])
}
```

Making `session_id` nullable is intentional — a subject mapping that is the same every year
does not need to be duplicated per session. Only create session-specific mappings when the
subject, faculty assignment, or syllabus actually changes.

---

## Important: `studentinfo.semester_id` Stays

Do **not** remove `studentinfo.semester_id`. It is a fast-read convenience field used on every
authenticated request (JWT decode, profile fetch, quiz scoping). Removing it would force an
expensive join on the most common code path.

**The rule going forward:**

- `studentinfo.semester_id` = fast read for current semester. Always kept in sync.
- `studentenrollmentinfo` = source of truth for history and session-aware features.

When a student advances, two things happen:

1. Update `studentinfo.semester_id` to the new semester (existing behavior, unchanged).
2. Mark the current enrollment `COMPLETED`, create a new `ACTIVE` enrollment for the new session.

---

## Which Features Use Which Anchor

This is the key architectural decision. Every new feature must be classified before building.

### Session-agnostic → anchor directly to `studentinfo`

These features describe the student as a person, not their academic state.
They persist across all semesters and sessions.

| Feature                 | Table                                        | Reason                                           |
| ----------------------- | -------------------------------------------- | ------------------------------------------------ |
| Skills                  | `studentskillsinfo`                          | A skill learned in Sem 3 is still yours in Sem 7 |
| Achievements            | `studentachievementinfo`                     | Certificates don't expire with sessions          |
| Portfolio / Projects    | `studentportfolioinfo`, `studentprojectinfo` | Career artifacts, permanent                      |
| Document vault          | `StudentDocuments`                           | Personal documents                               |
| Thoughts / growth meter | `studentthoughtsinfo`, `growthmetertimeline` | Longitudinal record                              |
| Profile, contact info   | `studentinfo`                                | Identity, not academic state                     |
| Tutor ratings           | `tutorinfo`, `tutorratinginfo`               | Reputation, not session-bound                    |

### Session-aware → anchor to `studentenrollmentinfo`

These features describe what happened during a specific term.

| Feature              | Table to create                  | Reason                             |
| -------------------- | -------------------------------- | ---------------------------------- |
| Marks tracker        | `studentmarksinfo`               | Marks belong to a specific session |
| Attendance           | `attendanceinfo`                 | Per-session, per-subject record    |
| Fee payment          | `feepaymentinfo`                 | Per academic year                  |
| ID card              | `studentidcardinfo`              | Valid for one academic year        |
| Bus pass             | `studentbuspassinfo`             | Valid for one session              |
| Detained / promotion | `EnrollmentStatus` on enrollment | Per-session academic outcome       |
| Exam timetable       | `examtimetableinfo`              | Session-specific exam schedule     |

### Subject + session aware → anchor to `subjectmappinginfo`

These features describe what happened for a specific subject in a specific session.

| Feature          | Table to create      | Reason                                       |
| ---------------- | -------------------- | -------------------------------------------- |
| Notes vault      | `subjectnotesinfo`   | Notes for "DBMS, CSE Sem 5, Odd 2024-25"     |
| PYQ vault        | `pyqvaultinfo`       | Past papers for a subject in a specific year |
| Syllabus tracker | `syllabustopicsinfo` | Topics covered this session for this subject |
| Assignment board | `assignmentinfo`     | Assignments belong to a subject in a session |

---

## Service Layer Rules

### Creating a new session

```js
static async createSession({ sessionName, academicYear, startDate, endDate }) {
  // New sessions are always created inactive
  return await prisma.academicsessioninfo.create({
    data: {
      session_name: sessionName,
      academic_year: academicYear,
      start_date: new Date(startDate),
      end_date: new Date(endDate),
      is_active: false,
    },
  });
}
```

### Activating a session (admin action — triggers semester advance)

This is the critical operation. It:

1. Deactivates the current session.
2. Activates the new session.
3. For each `ACTIVE` enrollment, marks it `COMPLETED` and creates a new `ACTIVE` enrollment
   for the new session with `semester_id + 1`.
4. Updates `studentinfo.semester_id` for all affected students.

```js
static async activateSession(newSessionId) {
  await prisma.$transaction(async (tx) => {

    // 1. Deactivate all current sessions
    await tx.academicsessioninfo.updateMany({
      where: { is_active: true },
      data: { is_active: false },
    });

    // 2. Activate the new session
    const newSession = await tx.academicsessioninfo.update({
      where: { session_id: newSessionId },
      data: { is_active: true },
    });

    // 3. Get all active enrollments (exclude final semester students and alumni)
    const activeEnrollments = await tx.studentenrollmentinfo.findMany({
      where: { status: 'ACTIVE' },
      include: { semesterinfo: true },
    });

    for (const enrollment of activeEnrollments) {
      // Mark current enrollment as completed
      await tx.studentenrollmentinfo.update({
        where: { enrollment_id: enrollment.enrollment_id },
        data: { status: 'COMPLETED' },
      });

      // Get next semester (semester_id + 1 in the curriculum)
      // Business logic: if already in final semester → mark as ALUMNI instead
      const nextSemesterId = enrollment.semester_id + 1;
      const nextSemester = await tx.semesterinfo.findUnique({
        where: { semester_id: nextSemesterId },
      });

      if (!nextSemester) {
        // Final semester — graduate the student
        await tx.studentenrollmentinfo.create({
          data: {
            student_id: enrollment.student_id,
            session_id: newSession.session_id,
            semester_id: enrollment.semester_id,
            course_id: enrollment.course_id,
            branch_id: enrollment.branch_id,
            status: 'ALUMNI',
          },
        });
        await tx.studentinfo.update({
          where: { student_id: enrollment.student_id },
          data: { is_student_alumni: true },
        });
      } else {
        // Advance to next semester
        await tx.studentenrollmentinfo.create({
          data: {
            student_id: enrollment.student_id,
            session_id: newSession.session_id,
            semester_id: nextSemesterId,
            course_id: enrollment.course_id,
            branch_id: enrollment.branch_id,
            status: 'ACTIVE',
          },
        });

        // Keep studentinfo.semester_id in sync (fast-read field)
        await tx.studentinfo.update({
          where: { student_id: enrollment.student_id },
          data: { semester_id: nextSemesterId },
        });
      }
    }
  });
}
```

> This runs in a Prisma transaction. If any step fails, the entire operation rolls back —
> no student is left in an inconsistent state.

### Enrolling a new student (on registration)

When a student registers, create their first enrollment for the currently active session.

```js
static async createStudent(studentData) {
  return await prisma.$transaction(async (tx) => {

    // Create student record (existing logic)
    const student = await tx.studentinfo.create({ data: { ...studentData } });

    // Find the currently active session
    const activeSession = await tx.academicsessioninfo.findFirst({
      where: { is_active: true },
    });

    // Create their first enrollment
    if (activeSession) {
      await tx.studentenrollmentinfo.create({
        data: {
          student_id: student.student_id,
          session_id: activeSession.session_id,
          semester_id: studentData.semesterId,
          course_id: studentData.programId,
          branch_id: studentData.branchId,
          status: 'ACTIVE',
        },
      });
    }

    return student;
  });
}
```

### Getting a student's current enrollment

Used by any session-aware feature to find the student's active session context.

```js
static async getActiveEnrollment(studentId) {
  const enrollment = await prisma.studentenrollmentinfo.findFirst({
    where: {
      student_id: studentId,
      status: 'ACTIVE',
    },
    include: {
      sessioninfo: true,
      semesterinfo: true,
    },
  });

  if (!enrollment) {
    throw new CustomError('No active enrollment found for this student', 404);
  }

  return enrollment;
}
```

### Getting a student's full semester history

Used by the marks tracker, performance timeline, and any historical view.

```js
static async getEnrollmentHistory(studentId) {
  return await prisma.studentenrollmentinfo.findMany({
    where: { student_id: studentId },
    include: {
      sessioninfo: true,
      semesterinfo: true,
    },
    orderBy: { created_at: 'asc' },
  });
}
```

---

## Common Query Patterns

### "What subjects does this student have this semester?"

```js
const enrollment = await getActiveEnrollment(studentId);

const subjects = await prisma.subjectmappinginfo.findMany({
  where: {
    course_id: enrollment.course_id,
    branch_id: enrollment.branch_id,
    semester_id: enrollment.semester_id,
    OR: [
      { session_id: enrollment.session_id }, // session-specific mapping
      { session_id: null }, // or evergreen mapping
    ],
  },
  include: { subjectinfo: true },
});
```

### "Is this bus pass / ID card still valid?"

```js
const activeSession = await prisma.academicsessioninfo.findFirst({
  where: { is_active: true },
});

// Bus pass is valid if it belongs to the currently active session
const isValid = busPass.session_id === activeSession.session_id;

// Or use date-based check for more precision
const now = new Date();
const isValid = now >= activeSession.start_date && now <= activeSession.end_date;
```

### "Show me notes for a subject from previous semesters"

```js
// Get all enrollments for the student (history)
const history = await getEnrollmentHistory(studentId);

// Get notes for a subject across all sessions the student was in
const sessionIds = history.map((e) => e.session_id);

const notes = await prisma.subjectnotesinfo.findMany({
  where: {
    subjectmappinginfo: {
      subject_id: subjectId,
      session_id: { in: sessionIds },
    },
  },
});
```

---

## Migration Plan

Do this in phases — no big bang required.

### Phase 1 — Add tables, seed from existing data

```sql
-- After running prisma migrate dev:

-- 1. Create the current active session
INSERT INTO academicsessioninfo (session_name, academic_year, start_date, end_date, is_active)
VALUES ('Odd Semester 2024-25', '2024-25', '2024-07-01', '2024-12-31', true);

-- 2. Seed one ACTIVE enrollment per existing student
INSERT INTO studentenrollmentinfo (student_id, session_id, semester_id, course_id, branch_id, status)
SELECT
  s.student_id,
  1,                          -- the session we just created
  s.semester_id,
  s.student_course_id,
  s.branch_id,
  'ACTIVE'
FROM studentinfo s
WHERE s.is_student_verified = true
  AND s.is_student_alumni = false;

-- 3. Update subjectmappinginfo — set session_id for existing rows
-- (leave as NULL initially — they become evergreen mappings)
```

### Phase 2 — Wire new features to session tables

All new features (notes, PYQs, marks, attendance, bus pass, ID card) use `session_id` from day one.
Existing features are untouched.

### Phase 3 — Backfill enrollment history (optional)

Reconstruct past enrollments from `course_admission_year` and current `semester_id`.
A student admitted in 2022 currently in Sem 5 was in Sem 1 in 2022, Sem 2 in early 2023, etc.
This can be scripted from the admission year and known session calendar.

---

## What Does NOT Change

These things work exactly as before — session tracking is additive, not a rewrite:

- JWT payload and `req.user` contents
- Auth middleware
- All existing student routes and controllers
- Quiz system
- Notification system
- Skills, achievements, portfolio
- `studentinfo.semester_id` (still updated in place, still used for fast reads)
