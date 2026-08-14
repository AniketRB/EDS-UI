-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "SchoolStatus" AS ENUM ('ACTIVE', 'TRIAL', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('INVITED', 'ACTIVE', 'INACTIVE', 'LOCKED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "UserKind" AS ENUM ('SYSTEM_ADMIN', 'PRINCIPAL', 'SCHOOL_ADMIN', 'STUDENT', 'TEACHER');

-- CreateEnum
CREATE TYPE "AssignmentRole" AS ENUM ('CLASS_TEACHER', 'SUBJECT_TEACHER', 'CO_TEACHER', 'SUBSTITUTE');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('FEMALE', 'MALE', 'OTHER', 'NOT_DISCLOSED');

-- CreateEnum
CREATE TYPE "ConfigScope" AS ENUM ('PLATFORM', 'PLAN', 'SCHOOL');

-- CreateEnum
CREATE TYPE "ConfigValueType" AS ENUM ('STRING', 'NUMBER', 'BOOLEAN', 'JSON');

-- CreateEnum
CREATE TYPE "GrowthCycleStatus" AS ENUM ('PLANNED', 'OPEN', 'FROZEN', 'COMPUTED', 'LOCKED');

-- CreateEnum
CREATE TYPE "GrowthDirection" AS ENUM ('UP', 'STEADY', 'NEEDS_ATTENTION');

-- CreateEnum
CREATE TYPE "ObservationType" AS ENUM ('PRAISE', 'FEEDBACK', 'CONCERN');

-- CreateEnum
CREATE TYPE "ConcernTier" AS ENUM ('TIER_1', 'TIER_2', 'TIER_3');

-- CreateEnum
CREATE TYPE "WorkflowStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'APPROVED', 'DECLINED', 'ARCHIVED', 'ESCALATED', 'RESOLVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ActivityEventType" AS ENUM ('QUIZ_ATTEMPTED', 'QUIZ_SCORE', 'RESOURCE_ACKNOWLEDGED', 'HOMEWORK_SUBMITTED', 'SPARK_ATTEMPTED', 'SPARK_STREAK_BADGE', 'ECHO_APPROVED', 'ECHO_REMARKED', 'ACHIEVEMENT_VERIFIED', 'OBSERVATION_LOGGED', 'BADGE_EARNED', 'MANUAL_ADJUSTMENT', 'REVERSAL');

-- CreateEnum
CREATE TYPE "QuizStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "QuestionType" AS ENUM ('MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER');

-- CreateEnum
CREATE TYPE "AttemptStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'AUTO_SCORED', 'MISSED');

-- CreateEnum
CREATE TYPE "ResourceType" AS ENUM ('NOTE', 'HOMEWORK', 'LINK', 'VIDEO', 'FILE');

-- CreateEnum
CREATE TYPE "ResourceTargetType" AS ENUM ('WHOLE_CLASS', 'INDIVIDUAL_STUDENTS', 'ALL_MY_CLASSES');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('ASSIGNED', 'SUBMITTED', 'LATE', 'REVIEWED');

-- CreateEnum
CREATE TYPE "SparkPromptStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'LIVE', 'CLOSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SparkResponseStatus" AS ENUM ('PENDING', 'APPROVED', 'SKIPPED', 'SELECTED_FOR_WALL', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "EchoStatus" AS ENUM ('PENDING', 'APPROVED', 'ARCHIVED', 'FEATURED');

-- CreateEnum
CREATE TYPE "DropStatus" AS ENUM ('REVIEWING', 'ADDRESSED', 'ESCALATED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "WallScope" AS ENUM ('CLASS', 'SCHOOL');

-- CreateEnum
CREATE TYPE "WallPostStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'REQUESTED_CHANGES', 'DECLINED', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "WallContentType" AS ENUM ('SPARK_PICK', 'ECHO_HIGHLIGHT', 'ASK_A_RESPONSE', 'ADMIN_POST', 'TEACHER_POST', 'PHOTO_GALLERY', 'ACHIEVEMENT');

-- CreateEnum
CREATE TYPE "NotificationCategory" AS ENUM ('ACADEMIC', 'SPARK_ECHO', 'SCHOOL_NOTICE', 'TEACHER_UPDATE', 'SYSTEM');

-- CreateEnum
CREATE TYPE "AnnouncementTarget" AS ENUM ('ALL', 'STUDENTS_ONLY', 'TEACHERS_ONLY', 'SPECIFIC_CLASS', 'PARENTS');

-- CreateEnum
CREATE TYPE "AnnouncementPriority" AS ENUM ('NORMAL', 'URGENT', 'FYI');

-- CreateEnum
CREATE TYPE "PlannerEventType" AS ENUM ('EXTRA_CLASS', 'REMEDIAL', 'SCHOOL_EVENT', 'STAFF_MEETING', 'OTHER');

-- CreateEnum
CREATE TYPE "AchievementStatus" AS ENUM ('SUBMITTED', 'VERIFIED', 'DECLINED', 'NEEDS_SECOND_APPROVAL');

-- CreateEnum
CREATE TYPE "BadgeVisibility" AS ENUM ('PRIVATE', 'SCHOOL', 'PUBLIC');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', 'VIEW', 'APPROVE', 'DECLINE', 'ESCALATE', 'RECALCULATE', 'IMPERSONATE', 'EXPORT');

-- CreateTable
CREATE TABLE "schools" (
    "id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "code" VARCHAR(24) NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "board" VARCHAR(80),
    "type" VARCHAR(80),
    "category" VARCHAR(80),
    "establishedYear" INTEGER,
    "website" VARCHAR(240),
    "contactEmail" VARCHAR(160),
    "contactPhone" VARCHAR(30),
    "whatsappPhone" VARCHAR(30),
    "region" VARCHAR(80),
    "address" TEXT,
    "addressJson" JSONB,
    "logoUrl" TEXT,
    "faviconUrl" TEXT,
    "primaryColor" VARCHAR(16),
    "secondaryColor" VARCHAR(16),
    "defaultLanguage" VARCHAR(40),
    "publicWallEnabled" BOOLEAN NOT NULL DEFAULT true,
    "status" "SchoolStatus" NOT NULL DEFAULT 'TRIAL',
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    "profile" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "schools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_years" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE NOT NULL,
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_terms" (
    "id" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "academic_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "config_values" (
    "id" UUID NOT NULL,
    "schoolId" UUID,
    "scope" "ConfigScope" NOT NULL DEFAULT 'SCHOOL',
    "key" VARCHAR(160) NOT NULL,
    "value" JSONB NOT NULL,
    "valueType" "ConfigValueType" NOT NULL DEFAULT 'JSON',
    "description" TEXT,
    "isSecret" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "config_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feature_flags" (
    "id" UUID NOT NULL,
    "schoolId" UUID,
    "key" VARCHAR(120) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "config" JSONB,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "schoolId" UUID,
    "slug" VARCHAR(120) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "module" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "schoolId" UUID,
    "slug" VARCHAR(80) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "roleId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "user_permission_overrides" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "allowed" BOOLEAN NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_permission_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "schoolId" UUID,
    "kind" "UserKind" NOT NULL,
    "email" VARCHAR(160),
    "normalizedEmail" VARCHAR(160),
    "phone" VARCHAR(30),
    "passwordHash" TEXT,
    "fullName" VARCHAR(160) NOT NULL,
    "avatarUrl" TEXT,
    "status" "UserStatus" NOT NULL DEFAULT 'INVITED',
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT false,
    "invitedAt" TIMESTAMPTZ(6),
    "lastLoginAt" TIMESTAMPTZ(6),
    "fcmToken" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "archivedAt" TIMESTAMPTZ(6),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_provisioning_requests" (
    "id" UUID NOT NULL,
    "actorUserId" UUID NOT NULL,
    "idempotencyKey" VARCHAR(160) NOT NULL,
    "requestHash" VARCHAR(64) NOT NULL,
    "schoolId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_provisioning_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "userId" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "startsAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMPTZ(6),

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "refreshHash" TEXT NOT NULL,
    "userAgent" TEXT,
    "ipHash" TEXT,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "revokedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_attempts" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "schoolId" UUID,
    "email" VARCHAR(160) NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "firstAttemptAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAttemptAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedUntil" TIMESTAMPTZ(6),
    "ipHash" TEXT,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "admissionNo" VARCHAR(60),
    "rollNo" VARCHAR(40),
    "gender" "Gender",
    "dateOfBirth" DATE,
    "guardianName" VARCHAR(160),
    "guardianPhone" VARCHAR(30),
    "aspiration" TEXT,
    "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "currentGrowthScore" DECIMAL(3,2),
    "currentGrowthState" VARCHAR(80),
    "personalBestScore" DECIMAL(3,2),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_profiles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "employeeNo" VARCHAR(60),
    "title" VARCHAR(120),
    "experience" VARCHAR(120),
    "education" TEXT,
    "bio" TEXT,
    "joinedOn" DATE,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "teacher_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_profiles" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "schoolId" UUID,
    "employeeNo" VARCHAR(60),
    "kind" "UserKind" NOT NULL,
    "years" INTEGER,
    "bio" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "admin_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parent_links" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "guardianName" VARCHAR(160),
    "guardianPhone" VARCHAR(30),
    "summaryOptIn" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMPTZ(6),
    "lastAccessedAt" TIMESTAMPTZ(6),
    "revokedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "parent_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grade_levels" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "gradeNumber" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "grade_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sections" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(40) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "class_sections" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "gradeLevelId" UUID NOT NULL,
    "sectionId" UUID NOT NULL,
    "displayName" VARCHAR(80) NOT NULL,
    "roomNo" VARCHAR(40),
    "capacity" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "class_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_enrollments" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "classSectionId" UUID NOT NULL,
    "rollNo" VARCHAR(40),
    "joinedOn" DATE,
    "leftOn" DATE,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "student_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subjects" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(40),
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "class_subjects" (
    "id" UUID NOT NULL,
    "classSectionId" UUID NOT NULL,
    "subjectId" UUID NOT NULL,
    "isCore" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "class_subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_assignments" (
    "id" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "classSectionId" UUID NOT NULL,
    "role" "AssignmentRole" NOT NULL,
    "startsOn" DATE,
    "endsOn" DATE,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "teacher_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subject_teacher_mappings" (
    "id" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "classSubjectId" UUID NOT NULL,
    "startsOn" DATE,
    "endsOn" DATE,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "subject_teacher_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "houses" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "color" VARCHAR(16),
    "points" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "houses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_house_memberships" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "houseId" UUID NOT NULL,
    "startsOn" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsOn" DATE,

    CONSTRAINT "student_house_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "growth_dimensions" (
    "id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "defaultWeight" DECIMAL(5,4) NOT NULL,
    "source" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "growth_dimensions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "growth_states" (
    "id" UUID NOT NULL,
    "code" VARCHAR(40) NOT NULL,
    "label" VARCHAR(80) NOT NULL,
    "minScore" DECIMAL(3,2) NOT NULL,
    "maxScore" DECIMAL(3,2) NOT NULL,
    "color" VARCHAR(16),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "growth_states_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "growth_cycles" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "academicTermId" UUID,
    "cycleNumber" INTEGER NOT NULL,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE NOT NULL,
    "status" "GrowthCycleStatus" NOT NULL DEFAULT 'PLANNED',
    "lastRecalculatedAt" TIMESTAMPTZ(6),
    "lockedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "growth_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "growth_score_snapshots" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "cycleId" UUID NOT NULL,
    "growthStateId" UUID,
    "overallScore" DECIMAL(3,2) NOT NULL,
    "direction" "GrowthDirection" NOT NULL DEFAULT 'STEADY',
    "computedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "summary" TEXT,
    "metadata" JSONB,

    CONSTRAINT "growth_score_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dimension_scores" (
    "id" UUID NOT NULL,
    "snapshotId" UUID NOT NULL,
    "dimensionId" UUID NOT NULL,
    "value" DECIMAL(5,2) NOT NULL,
    "weight" DECIMAL(5,4) NOT NULL,
    "insight" TEXT,
    "actionableTip" TEXT,
    "inputs" JSONB,

    CONSTRAINT "dimension_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_events" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "cycleId" UUID,
    "type" "ActivityEventType" NOT NULL,
    "sourceType" VARCHAR(80) NOT NULL,
    "sourceId" UUID,
    "points" INTEGER NOT NULL DEFAULT 0,
    "participationUnits" INTEGER NOT NULL DEFAULT 0,
    "outcomeUnits" INTEGER NOT NULL DEFAULT 0,
    "reason" TEXT,
    "reversedByEventId" UUID,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "observation_tags" (
    "id" UUID NOT NULL,
    "schoolId" UUID,
    "type" "ObservationType" NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "observation_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "observations" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "teacherUserId" UUID NOT NULL,
    "cycleId" UUID NOT NULL,
    "tagId" UUID,
    "type" "ObservationType" NOT NULL,
    "note" TEXT,
    "weight" DECIMAL(5,2) NOT NULL DEFAULT 1.0,
    "weighted" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "observations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concern_escalations" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "cycleId" UUID NOT NULL,
    "tier" "ConcernTier" NOT NULL,
    "status" "WorkflowStatus" NOT NULL DEFAULT 'PENDING',
    "triggeredByUserId" UUID,
    "notifiedParties" JSONB,
    "acknowledgedByUserId" UUID,
    "openedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMPTZ(6),
    "metadata" JSONB,

    CONSTRAINT "concern_escalations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disciplinary_incidents" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "adminUserId" UUID NOT NULL,
    "cycleId" UUID NOT NULL,
    "escalationId" UUID,
    "title" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "conductImpact" INTEGER NOT NULL DEFAULT -5,
    "parentNotifiedAt" TIMESTAMPTZ(6),
    "cleanCyclesCount" INTEGER NOT NULL DEFAULT 0,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "resolvedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "disciplinary_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anomaly_flags" (
    "id" UUID NOT NULL,
    "cycleId" UUID NOT NULL,
    "type" VARCHAR(120) NOT NULL,
    "subjectType" VARCHAR(80) NOT NULL,
    "subjectId" UUID,
    "details" JSONB NOT NULL,
    "principalVisible" BOOLEAN NOT NULL DEFAULT true,
    "resolvedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "anomaly_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quizzes" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "classSectionId" UUID NOT NULL,
    "classSubjectId" UUID,
    "teacherUserId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "instructions" TEXT,
    "deadline" TIMESTAMPTZ(6) NOT NULL,
    "answerKeyUnlockAt" TIMESTAMPTZ(6) NOT NULL,
    "status" "QuizStatus" NOT NULL DEFAULT 'DRAFT',
    "totalMarks" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "archivedAt" TIMESTAMPTZ(6),

    CONSTRAINT "quizzes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_questions" (
    "id" UUID NOT NULL,
    "quizId" UUID NOT NULL,
    "subjectId" UUID,
    "type" "QuestionType" NOT NULL DEFAULT 'MULTIPLE_CHOICE',
    "text" TEXT NOT NULL,
    "explanation" TEXT,
    "points" INTEGER NOT NULL DEFAULT 1,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,

    CONSTRAINT "quiz_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_options" (
    "id" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "quiz_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_attempts" (
    "id" UUID NOT NULL,
    "quizId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "status" "AttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "score" INTEGER NOT NULL DEFAULT 0,
    "maxScore" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMPTZ(6),
    "metadata" JSONB,

    CONSTRAINT "quiz_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_answers" (
    "id" UUID NOT NULL,
    "attemptId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "selectedOptionId" UUID,
    "textAnswer" TEXT,
    "isCorrect" BOOLEAN,
    "score" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "quiz_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resources" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "teacherUserId" UUID NOT NULL,
    "classSectionId" UUID,
    "classSubjectId" UUID,
    "type" "ResourceType" NOT NULL,
    "targetType" "ResourceTargetType" NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "body" TEXT,
    "attachmentUrl" TEXT,
    "deadline" TIMESTAMPTZ(6),
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resource_audiences" (
    "id" UUID NOT NULL,
    "resourceId" UUID NOT NULL,
    "studentId" UUID,
    "classSectionId" UUID,

    CONSTRAINT "resource_audiences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resource_acknowledgements" (
    "id" UUID NOT NULL,
    "resourceId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "acknowledgedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resource_acknowledgements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homework_submissions" (
    "id" UUID NOT NULL,
    "resourceId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
    "response" TEXT,
    "attachmentUrl" TEXT,
    "submittedAt" TIMESTAMPTZ(6),
    "reviewedAt" TIMESTAMPTZ(6),
    "feedback" TEXT,

    CONSTRAINT "homework_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spark_prompts" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "classSectionId" UUID,
    "createdByUserId" UUID,
    "promptText" TEXT NOT NULL,
    "promptDate" DATE NOT NULL,
    "launchAt" TIMESTAMPTZ(6) NOT NULL,
    "deadlineAt" TIMESTAMPTZ(6) NOT NULL,
    "status" "SparkPromptStatus" NOT NULL DEFAULT 'SCHEDULED',
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "spark_prompts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spark_responses" (
    "id" UUID NOT NULL,
    "promptId" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "responseText" TEXT NOT NULL,
    "autoTag" VARCHAR(80),
    "status" "SparkResponseStatus" NOT NULL DEFAULT 'PENDING',
    "selectedForWall" BOOLEAN NOT NULL DEFAULT false,
    "nameHiddenDuringSelection" BOOLEAN NOT NULL DEFAULT false,
    "submittedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "moderatedAt" TIMESTAMPTZ(6),
    "metadata" JSONB,

    CONSTRAINT "spark_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spark_streaks" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "currentStreak" INTEGER NOT NULL DEFAULT 0,
    "bestStreak" INTEGER NOT NULL DEFAULT 0,
    "lastParticipationDate" DATE,
    "goldBadgeEarned" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "spark_streaks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spark_wall_selections" (
    "id" UUID NOT NULL,
    "classSectionId" UUID NOT NULL,
    "weekStart" DATE NOT NULL,
    "selectedByUserId" UUID,
    "responseIds" UUID[],
    "namesRevealed" BOOLEAN NOT NULL DEFAULT false,
    "autoFeatured" BOOLEAN NOT NULL DEFAULT false,
    "lockedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "spark_wall_selections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "echoes" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "classSectionId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "status" "EchoStatus" NOT NULL DEFAULT 'PENDING',
    "moderatedByUserId" UUID,
    "archiveReason" TEXT,
    "conductBonus" INTEGER NOT NULL DEFAULT 0,
    "schoolWideVisible" BOOLEAN NOT NULL DEFAULT false,
    "featuredOnWall" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "moderatedAt" TIMESTAMPTZ(6),
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "echoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "echo_remarks" (
    "id" UUID NOT NULL,
    "echoId" UUID NOT NULL,
    "teacherUserId" UUID NOT NULL,
    "text" VARCHAR(200) NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "echo_remarks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drop_categories" (
    "id" UUID NOT NULL,
    "schoolId" UUID,
    "slug" VARCHAR(80) NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "routesTo" JSONB NOT NULL,
    "bypassClassTeacher" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "drop_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drop_submissions" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "status" "DropStatus" NOT NULL DEFAULT 'REVIEWING',
    "internalNotes" TEXT,
    "routedTo" JSONB,
    "addressedPublicNote" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "addressedAt" TIMESTAMPTZ(6),

    CONSTRAINT "drop_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "achievements" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "loggedByTeacherId" UUID,
    "verifiedByTeacherId" UUID,
    "title" VARCHAR(180) NOT NULL,
    "category" VARCHAR(120) NOT NULL,
    "evidenceUrl" TEXT,
    "description" TEXT,
    "status" "AchievementStatus" NOT NULL DEFAULT 'SUBMITTED',
    "verifiedAt" TIMESTAMPTZ(6),
    "secondApproverUserId" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "achievements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "badge_awards" (
    "id" UUID NOT NULL,
    "studentId" UUID NOT NULL,
    "type" VARCHAR(120) NOT NULL,
    "label" VARCHAR(160) NOT NULL,
    "visibility" "BadgeVisibility" NOT NULL DEFAULT 'PRIVATE',
    "permanent" BOOLEAN NOT NULL DEFAULT false,
    "metadata" JSONB,
    "earnedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "badge_awards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "honour_board_entries" (
    "id" UUID NOT NULL,
    "cycleId" UUID,
    "houseId" UUID,
    "studentId" UUID,
    "type" VARCHAR(80) NOT NULL,
    "points" INTEGER,
    "score" DECIMAL(5,2),
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "certificateGenerated" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "honour_board_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wall_posts" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "scope" "WallScope" NOT NULL,
    "classSectionId" UUID,
    "contentType" "WallContentType" NOT NULL,
    "authorUserId" UUID,
    "title" VARCHAR(180),
    "body" TEXT,
    "media" JSONB,
    "status" "WallPostStatus" NOT NULL DEFAULT 'DRAFT',
    "public" BOOLEAN NOT NULL DEFAULT false,
    "consentFlag" BOOLEAN NOT NULL DEFAULT false,
    "pinExpiry" TIMESTAMPTZ(6),
    "publishedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "wall_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wall_post_reviews" (
    "id" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "reviewerUserId" UUID,
    "action" VARCHAR(80) NOT NULL,
    "note" TEXT,
    "reviewedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wall_post_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wall_reactions" (
    "id" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "userId" UUID,
    "kind" VARCHAR(40) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wall_reactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "category" "NotificationCategory" NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "body" TEXT NOT NULL,
    "urgent" BOOLEAN NOT NULL DEFAULT false,
    "sourceType" VARCHAR(80),
    "sourceId" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMPTZ(6),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_recipients" (
    "id" UUID NOT NULL,
    "notificationId" UUID NOT NULL,
    "studentId" UUID,
    "userId" UUID,
    "readAt" TIMESTAMPTZ(6),
    "acknowledgedAt" TIMESTAMPTZ(6),
    "reminderCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "notification_recipients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcements" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "authorUserId" UUID NOT NULL,
    "target" "AnnouncementTarget" NOT NULL,
    "priority" "AnnouncementPriority" NOT NULL DEFAULT 'NORMAL',
    "title" VARCHAR(180) NOT NULL,
    "body" TEXT NOT NULL,
    "requiresAck" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMPTZ(6),
    "publishedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcement_class_targets" (
    "announcementId" UUID NOT NULL,
    "classSectionId" UUID NOT NULL,

    CONSTRAINT "announcement_class_targets_pkey" PRIMARY KEY ("announcementId","classSectionId")
);

-- CreateTable
CREATE TABLE "planner_events" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "teacherUserId" UUID NOT NULL,
    "classSectionId" UUID,
    "eventType" "PlannerEventType" NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT,
    "startsAt" TIMESTAMPTZ(6) NOT NULL,
    "endsAt" TIMESTAMPTZ(6),
    "notifiesStudents" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "planner_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_updates" (
    "id" UUID NOT NULL,
    "teacherUserId" UUID NOT NULL,
    "text" TEXT NOT NULL,
    "private" BOOLEAN NOT NULL DEFAULT true,
    "sharedWithAdmin" BOOLEAN NOT NULL DEFAULT false,
    "completed" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "work_updates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "performance_snapshots" (
    "id" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "avgStudentGrowth" DECIMAL(5,2),
    "resourcesShared" INTEGER NOT NULL DEFAULT 0,
    "echoReviewSpeedMinutes" INTEGER,
    "achievementVerifications" INTEGER NOT NULL DEFAULT 0,
    "wallPosts" INTEGER NOT NULL DEFAULT 0,
    "atRiskActions" INTEGER NOT NULL DEFAULT 0,
    "quizzesCreated" INTEGER NOT NULL DEFAULT 0,
    "attemptRate" DECIMAL(5,2),
    "computedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "performance_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "schoolId" UUID,
    "actorUserId" UUID,
    "action" "AuditAction" NOT NULL,
    "entityType" VARCHAR(120) NOT NULL,
    "entityId" UUID,
    "before" JSONB,
    "after" JSONB,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "viewing_as_sessions" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "adminUserId" UUID NOT NULL,
    "impersonatedUserId" UUID NOT NULL,
    "readOnly" BOOLEAN NOT NULL DEFAULT true,
    "startedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMPTZ(6),
    "reason" TEXT,

    CONSTRAINT "viewing_as_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_events" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "workflowKey" VARCHAR(120) NOT NULL,
    "instanceId" UUID NOT NULL,
    "eventType" VARCHAR(120) NOT NULL,
    "actorUserId" UUID,
    "payload" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "schools_code_key" ON "schools"("code");

-- CreateIndex
CREATE UNIQUE INDEX "schools_slug_key" ON "schools"("slug");

-- CreateIndex
CREATE INDEX "schools_status_idx" ON "schools"("status");

-- CreateIndex
CREATE INDEX "schools_board_idx" ON "schools"("board");

-- CreateIndex
CREATE INDEX "schools_type_idx" ON "schools"("type");

-- CreateIndex
CREATE INDEX "schools_category_idx" ON "schools"("category");

-- CreateIndex
CREATE INDEX "academic_years_schoolId_isCurrent_idx" ON "academic_years"("schoolId", "isCurrent");

-- CreateIndex
CREATE UNIQUE INDEX "academic_years_schoolId_name_key" ON "academic_years"("schoolId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "academic_terms_academicYearId_name_key" ON "academic_terms"("academicYearId", "name");

-- CreateIndex
CREATE INDEX "config_values_key_idx" ON "config_values"("key");

-- CreateIndex
CREATE UNIQUE INDEX "config_values_schoolId_scope_key_key" ON "config_values"("schoolId", "scope", "key");

-- CreateIndex
CREATE UNIQUE INDEX "feature_flags_schoolId_key_key" ON "feature_flags"("schoolId", "key");

-- CreateIndex
CREATE INDEX "permissions_module_idx" ON "permissions"("module");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_schoolId_slug_key" ON "permissions"("schoolId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "roles_schoolId_slug_key" ON "roles"("schoolId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "user_permission_overrides_userId_permissionId_key" ON "user_permission_overrides"("userId", "permissionId");

-- CreateIndex
CREATE INDEX "users_schoolId_kind_status_idx" ON "users"("schoolId", "kind", "status");

-- CreateIndex
CREATE UNIQUE INDEX "users_schoolId_normalizedEmail_key" ON "users"("schoolId", "normalizedEmail");

-- CreateIndex
CREATE INDEX "school_provisioning_requests_createdAt_idx" ON "school_provisioning_requests"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "school_provisioning_requests_actorUserId_idempotencyKey_key" ON "school_provisioning_requests"("actorUserId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "school_provisioning_requests_schoolId_key" ON "school_provisioning_requests"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_refreshHash_key" ON "user_sessions"("refreshHash");

-- CreateIndex
CREATE INDEX "user_sessions_userId_expiresAt_idx" ON "user_sessions"("userId", "expiresAt");

-- CreateIndex
CREATE INDEX "login_attempts_lockedUntil_idx" ON "login_attempts"("lockedUntil");

-- CreateIndex
CREATE UNIQUE INDEX "login_attempts_schoolId_email_key" ON "login_attempts"("schoolId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_userId_key" ON "student_profiles"("userId");

-- CreateIndex
CREATE INDEX "student_profiles_schoolId_idx" ON "student_profiles"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_schoolId_admissionNo_key" ON "student_profiles"("schoolId", "admissionNo");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_profiles_userId_key" ON "teacher_profiles"("userId");

-- CreateIndex
CREATE INDEX "teacher_profiles_schoolId_idx" ON "teacher_profiles"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_profiles_schoolId_employeeNo_key" ON "teacher_profiles"("schoolId", "employeeNo");

-- CreateIndex
CREATE UNIQUE INDEX "admin_profiles_userId_key" ON "admin_profiles"("userId");

-- CreateIndex
CREATE INDEX "admin_profiles_schoolId_kind_idx" ON "admin_profiles"("schoolId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "admin_profiles_schoolId_employeeNo_key" ON "admin_profiles"("schoolId", "employeeNo");

-- CreateIndex
CREATE UNIQUE INDEX "parent_links_tokenHash_key" ON "parent_links"("tokenHash");

-- CreateIndex
CREATE INDEX "parent_links_studentId_idx" ON "parent_links"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "grade_levels_schoolId_gradeNumber_key" ON "grade_levels"("schoolId", "gradeNumber");

-- CreateIndex
CREATE UNIQUE INDEX "grade_levels_schoolId_name_key" ON "grade_levels"("schoolId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "sections_schoolId_name_key" ON "sections"("schoolId", "name");

-- CreateIndex
CREATE INDEX "class_sections_schoolId_academicYearId_idx" ON "class_sections"("schoolId", "academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "class_sections_academicYearId_gradeLevelId_sectionId_key" ON "class_sections"("academicYearId", "gradeLevelId", "sectionId");

-- CreateIndex
CREATE INDEX "student_enrollments_classSectionId_isCurrent_idx" ON "student_enrollments"("classSectionId", "isCurrent");

-- CreateIndex
CREATE UNIQUE INDEX "student_enrollments_studentId_academicYearId_key" ON "student_enrollments"("studentId", "academicYearId");

-- CreateIndex
CREATE UNIQUE INDEX "student_enrollments_classSectionId_rollNo_key" ON "student_enrollments"("classSectionId", "rollNo");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_schoolId_code_key" ON "subjects"("schoolId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_schoolId_name_key" ON "subjects"("schoolId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "class_subjects_classSectionId_subjectId_key" ON "class_subjects"("classSectionId", "subjectId");

-- CreateIndex
CREATE INDEX "teacher_assignments_classSectionId_role_idx" ON "teacher_assignments"("classSectionId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_assignments_teacherId_classSectionId_role_key" ON "teacher_assignments"("teacherId", "classSectionId", "role");

-- CreateIndex
CREATE INDEX "subject_teacher_mappings_classSubjectId_isPrimary_idx" ON "subject_teacher_mappings"("classSubjectId", "isPrimary");

-- CreateIndex
CREATE UNIQUE INDEX "subject_teacher_mappings_teacherId_classSubjectId_key" ON "subject_teacher_mappings"("teacherId", "classSubjectId");

-- CreateIndex
CREATE UNIQUE INDEX "houses_schoolId_name_key" ON "houses"("schoolId", "name");

-- CreateIndex
CREATE INDEX "student_house_memberships_houseId_idx" ON "student_house_memberships"("houseId");

-- CreateIndex
CREATE UNIQUE INDEX "student_house_memberships_studentId_houseId_startsOn_key" ON "student_house_memberships"("studentId", "houseId", "startsOn");

-- CreateIndex
CREATE UNIQUE INDEX "growth_dimensions_code_key" ON "growth_dimensions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "growth_states_code_key" ON "growth_states"("code");

-- CreateIndex
CREATE INDEX "growth_cycles_schoolId_status_idx" ON "growth_cycles"("schoolId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "growth_cycles_schoolId_academicYearId_cycleNumber_key" ON "growth_cycles"("schoolId", "academicYearId", "cycleNumber");

-- CreateIndex
CREATE INDEX "growth_score_snapshots_cycleId_overallScore_idx" ON "growth_score_snapshots"("cycleId", "overallScore");

-- CreateIndex
CREATE UNIQUE INDEX "growth_score_snapshots_studentId_cycleId_key" ON "growth_score_snapshots"("studentId", "cycleId");

-- CreateIndex
CREATE UNIQUE INDEX "dimension_scores_snapshotId_dimensionId_key" ON "dimension_scores"("snapshotId", "dimensionId");

-- CreateIndex
CREATE INDEX "activity_events_schoolId_type_createdAt_idx" ON "activity_events"("schoolId", "type", "createdAt");

-- CreateIndex
CREATE INDEX "activity_events_studentId_createdAt_idx" ON "activity_events"("studentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "observation_tags_schoolId_slug_key" ON "observation_tags"("schoolId", "slug");

-- CreateIndex
CREATE INDEX "observations_studentId_cycleId_type_idx" ON "observations"("studentId", "cycleId", "type");

-- CreateIndex
CREATE INDEX "observations_teacherUserId_cycleId_idx" ON "observations"("teacherUserId", "cycleId");

-- CreateIndex
CREATE INDEX "concern_escalations_cycleId_tier_status_idx" ON "concern_escalations"("cycleId", "tier", "status");

-- CreateIndex
CREATE INDEX "disciplinary_incidents_cycleId_resolved_idx" ON "disciplinary_incidents"("cycleId", "resolved");

-- CreateIndex
CREATE INDEX "anomaly_flags_cycleId_type_idx" ON "anomaly_flags"("cycleId", "type");

-- CreateIndex
CREATE INDEX "quizzes_schoolId_status_deadline_idx" ON "quizzes"("schoolId", "status", "deadline");

-- CreateIndex
CREATE INDEX "quizzes_classSectionId_deadline_idx" ON "quizzes"("classSectionId", "deadline");

-- CreateIndex
CREATE INDEX "quiz_questions_quizId_sortOrder_idx" ON "quiz_questions"("quizId", "sortOrder");

-- CreateIndex
CREATE INDEX "quiz_options_questionId_sortOrder_idx" ON "quiz_options"("questionId", "sortOrder");

-- CreateIndex
CREATE INDEX "quiz_attempts_studentId_submittedAt_idx" ON "quiz_attempts"("studentId", "submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_attempts_quizId_studentId_key" ON "quiz_attempts"("quizId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_answers_attemptId_questionId_key" ON "quiz_answers"("attemptId", "questionId");

-- CreateIndex
CREATE INDEX "resources_schoolId_type_createdAt_idx" ON "resources"("schoolId", "type", "createdAt");

-- CreateIndex
CREATE INDEX "resource_audiences_resourceId_idx" ON "resource_audiences"("resourceId");

-- CreateIndex
CREATE UNIQUE INDEX "resource_acknowledgements_resourceId_studentId_key" ON "resource_acknowledgements"("resourceId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "homework_submissions_resourceId_studentId_key" ON "homework_submissions"("resourceId", "studentId");

-- CreateIndex
CREATE INDEX "spark_prompts_schoolId_status_promptDate_idx" ON "spark_prompts"("schoolId", "status", "promptDate");

-- CreateIndex
CREATE UNIQUE INDEX "spark_prompts_schoolId_classSectionId_promptDate_key" ON "spark_prompts"("schoolId", "classSectionId", "promptDate");

-- CreateIndex
CREATE INDEX "spark_responses_studentId_submittedAt_idx" ON "spark_responses"("studentId", "submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "spark_responses_promptId_studentId_key" ON "spark_responses"("promptId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "spark_streaks_studentId_key" ON "spark_streaks"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "spark_wall_selections_classSectionId_weekStart_key" ON "spark_wall_selections"("classSectionId", "weekStart");

-- CreateIndex
CREATE INDEX "echoes_classSectionId_status_createdAt_idx" ON "echoes"("classSectionId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "echo_remarks_echoId_idx" ON "echo_remarks"("echoId");

-- CreateIndex
CREATE UNIQUE INDEX "drop_categories_schoolId_slug_key" ON "drop_categories"("schoolId", "slug");

-- CreateIndex
CREATE INDEX "drop_submissions_schoolId_status_createdAt_idx" ON "drop_submissions"("schoolId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "achievements_studentId_status_idx" ON "achievements"("studentId", "status");

-- CreateIndex
CREATE INDEX "badge_awards_studentId_earnedAt_idx" ON "badge_awards"("studentId", "earnedAt");

-- CreateIndex
CREATE INDEX "honour_board_entries_cycleId_type_idx" ON "honour_board_entries"("cycleId", "type");

-- CreateIndex
CREATE INDEX "wall_posts_schoolId_scope_status_publishedAt_idx" ON "wall_posts"("schoolId", "scope", "status", "publishedAt");

-- CreateIndex
CREATE INDEX "wall_post_reviews_postId_idx" ON "wall_post_reviews"("postId");

-- CreateIndex
CREATE UNIQUE INDEX "wall_reactions_postId_userId_kind_key" ON "wall_reactions"("postId", "userId", "kind");

-- CreateIndex
CREATE INDEX "notifications_schoolId_category_createdAt_idx" ON "notifications"("schoolId", "category", "createdAt");

-- CreateIndex
CREATE INDEX "notification_recipients_notificationId_idx" ON "notification_recipients"("notificationId");

-- CreateIndex
CREATE INDEX "notification_recipients_studentId_readAt_idx" ON "notification_recipients"("studentId", "readAt");

-- CreateIndex
CREATE INDEX "announcements_schoolId_priority_publishedAt_idx" ON "announcements"("schoolId", "priority", "publishedAt");

-- CreateIndex
CREATE INDEX "planner_events_schoolId_startsAt_idx" ON "planner_events"("schoolId", "startsAt");

-- CreateIndex
CREATE INDEX "work_updates_teacherUserId_sharedWithAdmin_createdAt_idx" ON "work_updates"("teacherUserId", "sharedWithAdmin", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "performance_snapshots_teacherId_periodStart_periodEnd_key" ON "performance_snapshots"("teacherId", "periodStart", "periodEnd");

-- CreateIndex
CREATE INDEX "audit_logs_schoolId_entityType_entityId_idx" ON "audit_logs"("schoolId", "entityType", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_actorUserId_createdAt_idx" ON "audit_logs"("actorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "viewing_as_sessions_schoolId_startedAt_idx" ON "viewing_as_sessions"("schoolId", "startedAt");

-- CreateIndex
CREATE INDEX "workflow_events_schoolId_workflowKey_instanceId_idx" ON "workflow_events"("schoolId", "workflowKey", "instanceId");

-- AddForeignKey
ALTER TABLE "academic_years" ADD CONSTRAINT "academic_years_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_terms" ADD CONSTRAINT "academic_terms_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "config_values" ADD CONSTRAINT "config_values_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feature_flags" ADD CONSTRAINT "feature_flags_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permissions" ADD CONSTRAINT "permissions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permission_overrides" ADD CONSTRAINT "user_permission_overrides_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_permission_overrides" ADD CONSTRAINT "user_permission_overrides_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_provisioning_requests" ADD CONSTRAINT "school_provisioning_requests_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_provisioning_requests" ADD CONSTRAINT "school_provisioning_requests_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "login_attempts" ADD CONSTRAINT "login_attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_profiles" ADD CONSTRAINT "teacher_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_profiles" ADD CONSTRAINT "admin_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_links" ADD CONSTRAINT "parent_links_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grade_levels" ADD CONSTRAINT "grade_levels_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sections" ADD CONSTRAINT "class_sections_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sections" ADD CONSTRAINT "class_sections_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sections" ADD CONSTRAINT "class_sections_gradeLevelId_fkey" FOREIGN KEY ("gradeLevelId") REFERENCES "grade_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sections" ADD CONSTRAINT "class_sections_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_classSectionId_fkey" FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_subjects" ADD CONSTRAINT "class_subjects_classSectionId_fkey" FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_subjects" ADD CONSTRAINT "class_subjects_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_assignments" ADD CONSTRAINT "teacher_assignments_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teacher_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_assignments" ADD CONSTRAINT "teacher_assignments_classSectionId_fkey" FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_teacher_mappings" ADD CONSTRAINT "subject_teacher_mappings_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teacher_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subject_teacher_mappings" ADD CONSTRAINT "subject_teacher_mappings_classSubjectId_fkey" FOREIGN KEY ("classSubjectId") REFERENCES "class_subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "houses" ADD CONSTRAINT "houses_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_house_memberships" ADD CONSTRAINT "student_house_memberships_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_house_memberships" ADD CONSTRAINT "student_house_memberships_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "houses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "growth_cycles" ADD CONSTRAINT "growth_cycles_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "growth_cycles" ADD CONSTRAINT "growth_cycles_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "growth_cycles" ADD CONSTRAINT "growth_cycles_academicTermId_fkey" FOREIGN KEY ("academicTermId") REFERENCES "academic_terms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "growth_score_snapshots" ADD CONSTRAINT "growth_score_snapshots_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "growth_score_snapshots" ADD CONSTRAINT "growth_score_snapshots_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "growth_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "growth_score_snapshots" ADD CONSTRAINT "growth_score_snapshots_growthStateId_fkey" FOREIGN KEY ("growthStateId") REFERENCES "growth_states"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dimension_scores" ADD CONSTRAINT "dimension_scores_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "growth_score_snapshots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dimension_scores" ADD CONSTRAINT "dimension_scores_dimensionId_fkey" FOREIGN KEY ("dimensionId") REFERENCES "growth_dimensions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "growth_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_teacherUserId_fkey" FOREIGN KEY ("teacherUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "growth_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "observation_tags"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concern_escalations" ADD CONSTRAINT "concern_escalations_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concern_escalations" ADD CONSTRAINT "concern_escalations_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "growth_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disciplinary_incidents" ADD CONSTRAINT "disciplinary_incidents_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disciplinary_incidents" ADD CONSTRAINT "disciplinary_incidents_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disciplinary_incidents" ADD CONSTRAINT "disciplinary_incidents_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "growth_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anomaly_flags" ADD CONSTRAINT "anomaly_flags_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "growth_cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_teacherUserId_fkey" FOREIGN KEY ("teacherUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_classSectionId_fkey" FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_classSubjectId_fkey" FOREIGN KEY ("classSubjectId") REFERENCES "class_subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_options" ADD CONSTRAINT "quiz_options_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "quiz_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_quizId_fkey" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_answers" ADD CONSTRAINT "quiz_answers_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "quiz_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_answers" ADD CONSTRAINT "quiz_answers_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "quiz_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_answers" ADD CONSTRAINT "quiz_answers_selectedOptionId_fkey" FOREIGN KEY ("selectedOptionId") REFERENCES "quiz_options"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resources" ADD CONSTRAINT "resources_teacherUserId_fkey" FOREIGN KEY ("teacherUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resources" ADD CONSTRAINT "resources_classSectionId_fkey" FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resources" ADD CONSTRAINT "resources_classSubjectId_fkey" FOREIGN KEY ("classSubjectId") REFERENCES "class_subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_audiences" ADD CONSTRAINT "resource_audiences_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "resources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_acknowledgements" ADD CONSTRAINT "resource_acknowledgements_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "resources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_acknowledgements" ADD CONSTRAINT "resource_acknowledgements_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "resources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spark_prompts" ADD CONSTRAINT "spark_prompts_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spark_prompts" ADD CONSTRAINT "spark_prompts_classSectionId_fkey" FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spark_prompts" ADD CONSTRAINT "spark_prompts_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spark_responses" ADD CONSTRAINT "spark_responses_promptId_fkey" FOREIGN KEY ("promptId") REFERENCES "spark_prompts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spark_responses" ADD CONSTRAINT "spark_responses_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spark_streaks" ADD CONSTRAINT "spark_streaks_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "echoes" ADD CONSTRAINT "echoes_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "echoes" ADD CONSTRAINT "echoes_classSectionId_fkey" FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "echoes" ADD CONSTRAINT "echoes_moderatedByUserId_fkey" FOREIGN KEY ("moderatedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "echo_remarks" ADD CONSTRAINT "echo_remarks_echoId_fkey" FOREIGN KEY ("echoId") REFERENCES "echoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "echo_remarks" ADD CONSTRAINT "echo_remarks_teacherUserId_fkey" FOREIGN KEY ("teacherUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drop_submissions" ADD CONSTRAINT "drop_submissions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "drop_submissions" ADD CONSTRAINT "drop_submissions_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "drop_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_loggedByTeacherId_fkey" FOREIGN KEY ("loggedByTeacherId") REFERENCES "teacher_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_verifiedByTeacherId_fkey" FOREIGN KEY ("verifiedByTeacherId") REFERENCES "teacher_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "badge_awards" ADD CONSTRAINT "badge_awards_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "honour_board_entries" ADD CONSTRAINT "honour_board_entries_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "growth_cycles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "honour_board_entries" ADD CONSTRAINT "honour_board_entries_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "houses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wall_posts" ADD CONSTRAINT "wall_posts_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wall_posts" ADD CONSTRAINT "wall_posts_classSectionId_fkey" FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wall_post_reviews" ADD CONSTRAINT "wall_post_reviews_postId_fkey" FOREIGN KEY ("postId") REFERENCES "wall_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wall_reactions" ADD CONSTRAINT "wall_reactions_postId_fkey" FOREIGN KEY ("postId") REFERENCES "wall_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_recipients" ADD CONSTRAINT "notification_recipients_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_recipients" ADD CONSTRAINT "notification_recipients_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_class_targets" ADD CONSTRAINT "announcement_class_targets_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "announcements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_class_targets" ADD CONSTRAINT "announcement_class_targets_classSectionId_fkey" FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planner_events" ADD CONSTRAINT "planner_events_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planner_events" ADD CONSTRAINT "planner_events_teacherUserId_fkey" FOREIGN KEY ("teacherUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planner_events" ADD CONSTRAINT "planner_events_classSectionId_fkey" FOREIGN KEY ("classSectionId") REFERENCES "class_sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_updates" ADD CONSTRAINT "work_updates_teacherUserId_fkey" FOREIGN KEY ("teacherUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "performance_snapshots" ADD CONSTRAINT "performance_snapshots_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teacher_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "viewing_as_sessions" ADD CONSTRAINT "viewing_as_sessions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "viewing_as_sessions" ADD CONSTRAINT "viewing_as_sessions_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "viewing_as_sessions" ADD CONSTRAINT "viewing_as_sessions_impersonatedUserId_fkey" FOREIGN KEY ("impersonatedUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_events" ADD CONSTRAINT "workflow_events_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Platform-scoped rows use NULL schoolId. PostgreSQL treats NULL values as
-- distinct in ordinary composite unique indexes, so explicit partial indexes
-- enforce one canonical platform record per identity.
CREATE UNIQUE INDEX "users_platform_normalizedEmail_key"
  ON "users"("normalizedEmail")
  WHERE "schoolId" IS NULL AND "normalizedEmail" IS NOT NULL;

CREATE UNIQUE INDEX "roles_platform_slug_key"
  ON "roles"("slug")
  WHERE "schoolId" IS NULL;

CREATE UNIQUE INDEX "permissions_platform_slug_key"
  ON "permissions"("slug")
  WHERE "schoolId" IS NULL;

CREATE UNIQUE INDEX "config_values_platform_scope_key"
  ON "config_values"("scope", "key")
  WHERE "schoolId" IS NULL;

CREATE UNIQUE INDEX "feature_flags_platform_key"
  ON "feature_flags"("key")
  WHERE "schoolId" IS NULL;

CREATE UNIQUE INDEX "observation_tags_platform_slug_key"
  ON "observation_tags"("slug")
  WHERE "schoolId" IS NULL;

CREATE UNIQUE INDEX "drop_categories_platform_slug_key"
  ON "drop_categories"("slug")
  WHERE "schoolId" IS NULL;

-- One current academic year is allowed per school.
CREATE UNIQUE INDEX "academic_years_one_current_per_school"
  ON "academic_years"("schoolId")
  WHERE "isCurrent" = true;

-- Core lifecycle and privacy invariants that should not depend on application
-- validation alone.
ALTER TABLE "users"
  ADD CONSTRAINT "users_kind_school_scope_check"
  CHECK (
    ("kind" = 'SYSTEM_ADMIN' AND "schoolId" IS NULL)
    OR
    ("kind" <> 'SYSTEM_ADMIN' AND "schoolId" IS NOT NULL)
  );

ALTER TABLE "academic_years"
  ADD CONSTRAINT "academic_years_date_order_check" CHECK ("startsOn" < "endsOn");

ALTER TABLE "academic_terms"
  ADD CONSTRAINT "academic_terms_date_order_check" CHECK ("startsOn" < "endsOn");

ALTER TABLE "growth_cycles"
  ADD CONSTRAINT "growth_cycles_date_order_check" CHECK ("startsOn" < "endsOn");

ALTER TABLE "growth_score_snapshots"
  ADD CONSTRAINT "growth_score_snapshots_range_check" CHECK ("overallScore" BETWEEN 1.0 AND 5.0);

ALTER TABLE "student_profiles"
  ADD CONSTRAINT "student_profiles_current_growth_range_check"
  CHECK ("currentGrowthScore" IS NULL OR "currentGrowthScore" BETWEEN 1.0 AND 5.0);

ALTER TABLE "growth_states"
  ADD CONSTRAINT "growth_states_valid_band_check"
  CHECK ("minScore" >= 1.0 AND "maxScore" <= 5.0 AND "minScore" <= "maxScore");

ALTER TABLE "notification_recipients"
  ADD CONSTRAINT "notification_recipients_one_recipient_check"
  CHECK (num_nonnulls("studentId", "userId") = 1);

ALTER TABLE "resource_audiences"
  ADD CONSTRAINT "resource_audiences_one_target_check"
  CHECK (num_nonnulls("studentId", "classSectionId") = 1);

ALTER TABLE "wall_posts"
  ADD CONSTRAINT "wall_posts_scope_check"
  CHECK (
    ("scope" = 'CLASS' AND "classSectionId" IS NOT NULL)
    OR
    ("scope" = 'SCHOOL' AND "classSectionId" IS NULL)
  );
