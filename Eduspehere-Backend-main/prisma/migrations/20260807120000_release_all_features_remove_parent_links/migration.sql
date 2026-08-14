DELETE FROM "feature_flags" WHERE "key" = 'parentLinks.enabled';

DROP TABLE IF EXISTS "parent_links";

CREATE TABLE "skill_definitions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "category" VARCHAR(80) NOT NULL,
  "description" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "skill_definitions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "skill_definitions_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "skill_definitions_schoolId_category_name_key" ON "skill_definitions"("schoolId", "category", "name");
CREATE INDEX "skill_definitions_schoolId_isActive_category_sortOrder_idx" ON "skill_definitions"("schoolId", "isActive", "category", "sortOrder");

CREATE TABLE "student_skills" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "studentId" UUID NOT NULL,
  "skillId" UUID NOT NULL,
  "level" INTEGER NOT NULL,
  "evidenceNote" VARCHAR(1000),
  "verifiedById" UUID NOT NULL,
  "verifiedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_skills_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "student_skills_level_check" CHECK ("level" BETWEEN 1 AND 5),
  CONSTRAINT "student_skills_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "student_skills_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "student_skills_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "skill_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "student_skills_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "student_skills_studentId_skillId_key" ON "student_skills"("studentId", "skillId");
CREATE INDEX "student_skills_schoolId_skillId_level_idx" ON "student_skills"("schoolId", "skillId", "level");

INSERT INTO "skill_definitions" ("schoolId", "name", "category", "description", "sortOrder")
SELECT school."id", defaults."name", defaults."category", defaults."description", defaults."sortOrder"
FROM "schools" school
CROSS JOIN (VALUES
  ('Communication', 'Life Skills', 'Expresses ideas clearly and listens actively.', 10),
  ('Collaboration', 'Life Skills', 'Works constructively with peers.', 20),
  ('Critical Thinking', 'Thinking Skills', 'Evaluates information and solves problems.', 30),
  ('Creativity', 'Thinking Skills', 'Develops original ideas and approaches.', 40),
  ('Digital Literacy', 'Applied Skills', 'Uses digital tools safely and effectively.', 50)
) AS defaults("name", "category", "description", "sortOrder")
ON CONFLICT ("schoolId", "category", "name") DO NOTHING;

INSERT INTO "feature_flags" ("id", "schoolId", "key", "enabled", "description", "createdAt", "updatedAt")
SELECT gen_random_uuid(), school."id", feature."key", TRUE, feature."description", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "schools" school
CROSS JOIN (VALUES
  ('growth.enabled', 'Fifteen-day append-only Growth cycles with protected observation and incident workflows.'),
  ('spark.enabled', 'Daily Spark participation with blind, moderated weekly Wall selection.'),
  ('spark.perClass', 'Class-specific Spark prompts and relationship-scoped moderation.'),
  ('echo.enabled', 'Named, moderated student reflections.'),
  ('drop.enabled', 'Anonymous safety channel with ephemeral rate limiting and audited administration.'),
  ('quiz.enabled', 'Secure mapped-teacher quizzes with locked answer keys and auto-scoring.'),
  ('classWall.enabled', 'Class-scoped collaboration wall.'),
  ('schoolWall.enabled', 'Public approved School Wall.'),
  ('houseCup.enabled', 'Culture-only House Cup points and administrator recognition.'),
  ('skillsMatrix.enabled', 'Verified per-student skills matrix.')
) AS feature("key", "description")
ON CONFLICT ("schoolId", "key") DO UPDATE SET
  "enabled" = TRUE,
  "description" = EXCLUDED."description",
  "updatedAt" = CURRENT_TIMESTAMP;
