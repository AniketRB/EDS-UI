-- Supports tenant-wide audit pagination ordered by newest activity first.
CREATE INDEX "audit_logs_schoolId_createdAt_idx"
ON "audit_logs"("schoolId", "createdAt");
