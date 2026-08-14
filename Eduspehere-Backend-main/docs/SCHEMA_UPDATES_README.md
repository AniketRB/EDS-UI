# Proposed Schema Updates

## Overview

This document outlines the proposed schema updates to support:

1. General topic quizzes (behavioral, personality tests, etc.)
2. Improved faculty-subject mapping
3. Better handling of subjects taught across multiple branches

## 1. Quiz Schema Updates

### Problem

Currently, all quizzes must be associated with a subject. We need to support general quizzes like behavioral assessments that aren't tied to any academic subject but still need to target specific student groups.

### Solution 1: Support for General Topic Quizzes

```prisma
model quizroominfo {
  quiz_id            Int        @id @default(autoincrement())
  quiz_title         String
  quiz_description   String?
  course_id          Int        // Keep required for student targeting
  branch_id          Int        // Keep required for student targeting
  semester_id        Int        // Keep required for student targeting
  subject_id         Int?       // Make OPTIONAL (was required)
  subject_mapping_id Int?       // Already optional
  quiz_category      String?    // NEW FIELD: "behavioral", "personality", "academic", etc.
  creator_id         Int?
  instructions       String?
  time_limit         Int?       @default(0)
  passing_score      Int?       @default(0)
  shuffle_questions  Boolean    @default(false)
  access_code        String?
  status             QuizStatus @default(DRAFT)
  scheduled_at       DateTime?  @default(now())
  created_at         DateTime?  @default(now())

  // Relations remain the same but with optional subject
  subjectsinfo        subjectsinfo?       @relation(fields: [subject_id], references: [subject_id])
  // ... other relations
}
```

### Solution 2: Better Subject-Branch Mapping for Quizzes

For subjects taught across multiple branches (e.g., Business Communication taught to CSE, Mech, and Civil), we need clear quiz targeting.

```prisma
model quizroominfo {
  quiz_id            Int        @id @default(autoincrement())
  quiz_title         String
  quiz_description   String?

  // Option A: Use subject_mapping_id as primary identifier
  subject_mapping_id Int?       // Links to specific subject-branch-semester combo
  quiz_category      String?    // For non-academic quizzes

  // Remove redundant fields (they're available through subject_mapping relation)
  // course_id, branch_id, semester_id, subject_id can be removed

  creator_id         Int?
  instructions       String?
  time_limit         Int?       @default(0)
  passing_score      Int?       @default(0)
  shuffle_questions  Boolean    @default(false)
  access_code        String?
  status             QuizStatus @default(DRAFT)
  scheduled_at       DateTime?  @default(now())
  created_at         DateTime?  @default(now())

  subjectmappinginfo  subjectmappinginfo? @relation(fields: [subject_mapping_id], references: [mapping_id])
  userrolesinfo       userrolesinfo?      @relation(fields: [creator_id], references: [user_role_id])
  // ... other relations
}
```

## 2. Faculty Mapping Updates

### Problem

The current `facultysubjectmappinginfo` table has confusing relations and redundant fields.

### Solution: Simplified Faculty-Subject Mapping

```prisma
model facultysubjectmappinginfo {
  user_role_id        Int
  subject_mapping_id  Int    // Links to specific subject-branch-semester combination
  academic_year       String?     // e.g., "2024-25"
  is_active          Boolean     @default(true)
  created_at         DateTime?   @default(now())
  updated_at         DateTime?   @default(now())

  userrolesinfo      userrolesinfo      @relation(fields: [user_role_id], references: [user_role_id])
  subjectmappinginfo subjectmappinginfo @relation(fields: [subject_mapping_id], references: [mapping_id])

  @@id([user_role_id, subject_mapping_id])
  @@index([user_role_id])
  @@index([subject_mapping_id])
}
```

## 3. Understanding the Subject Mapping Pattern

### Current Design (Keep As Is)

```prisma
// Core subject information
model subjectsinfo {
  subject_id    Int      @id @default(autoincrement())
  subject_name  String   // e.g., "Business Communication", "Engineering Mathematics"
  subject_code  String   // e.g., "BC101", "MATH201"
  // ... other fields
}

// Maps subjects to specific course-branch-semester combinations
model subjectmappinginfo {
  mapping_id   Int @id @default(autoincrement())
  subject_id   Int
  branch_id    Int
  course_id    Int
  semester_id  Int

  // This creates unique combinations like:
  // - Business Communication for CSE Semester 3
  // - Business Communication for Mech Semester 3
  // - Business Communication for Civil Semester 3

  @@unique([subject_id, branch_id, course_id, semester_id])
}
```

## Benefits of These Changes

1. **Flexibility**: Support both academic and non-academic quizzes
2. **Clarity**: Each quiz clearly targets specific student groups
3. **No Ambiguity**: Faculty teaching shared subjects can create branch-specific quizzes
4. **Maintainability**: Cleaner relations without redundant fields
5. **Scalability**: Easy to add new quiz categories or subject mappings

## Migration Strategy

1. **Phase 1**: Update schema with backward compatibility
   - Make `subject_id` optional in `quizroominfo`
   - Add `quiz_category` field
   - Clean up `facultysubjectmappinginfo`

2. **Phase 2**: Migrate existing data
   - Set `quiz_category = 'academic'` for all existing quizzes
   - Ensure all quizzes have proper `subject_mapping_id`

3. **Phase 3**: Update application code
   - Handle optional subjects in quiz creation
   - Add UI for quiz category selection
   - Update faculty mapping interfaces

## Example Use Cases

### Academic Quiz

- Business Communication quiz for CSE Branch only
- Uses `subject_mapping_id` to target specific offering
- `quiz_category = 'academic'`

### General Quiz

- Personality assessment for all Semester 1 students
- No `subject_id` or `subject_mapping_id`
- `quiz_category = 'personality'`
- Still uses `course_id`, `branch_id`, `semester_id` for targeting
