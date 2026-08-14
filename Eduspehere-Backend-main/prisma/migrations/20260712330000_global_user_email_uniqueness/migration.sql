DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "users"
    WHERE "normalizedEmail" IS NOT NULL
    GROUP BY "normalizedEmail"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot enforce global user email uniqueness: duplicate normalizedEmail values exist';
  END IF;
END $$;

DROP INDEX IF EXISTS "users_schoolId_normalizedEmail_key";
DROP INDEX IF EXISTS "users_platform_normalizedEmail_key";

CREATE UNIQUE INDEX "users_normalizedEmail_key"
  ON "users"("normalizedEmail");
