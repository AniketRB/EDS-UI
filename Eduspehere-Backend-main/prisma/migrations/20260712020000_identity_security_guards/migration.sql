CREATE UNIQUE INDEX "login_attempts_platform_email_key"
ON "login_attempts"("email")
WHERE "schoolId" IS NULL;
