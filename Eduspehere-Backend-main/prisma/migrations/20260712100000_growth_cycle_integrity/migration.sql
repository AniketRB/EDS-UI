-- Recalculation is append-only: prior snapshots remain historical and only one
-- version is current for a student/cycle pair.
ALTER TABLE "growth_score_snapshots"
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "isCurrent" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "supersededAt" TIMESTAMPTZ(6);

DROP INDEX "growth_score_snapshots_studentId_cycleId_key";

CREATE UNIQUE INDEX "growth_score_snapshots_studentId_cycleId_version_key"
ON "growth_score_snapshots"("studentId", "cycleId", "version");

CREATE INDEX "growth_score_snapshots_studentId_cycleId_isCurrent_idx"
ON "growth_score_snapshots"("studentId", "cycleId", "isCurrent");

CREATE UNIQUE INDEX "growth_score_snapshots_one_current_idx"
ON "growth_score_snapshots"("studentId", "cycleId")
WHERE "isCurrent" = true;

ALTER TABLE "growth_cycles"
  ADD CONSTRAINT "growth_cycles_exactly_fifteen_days_check"
  CHECK (("endsOn" - "startsOn") = 14);

ALTER TABLE "growth_score_snapshots"
  ADD CONSTRAINT "growth_score_snapshots_positive_version_check"
  CHECK ("version" > 0);

ALTER TABLE "observations"
  ADD CONSTRAINT "observations_weight_consistency_check"
  CHECK (
    ("weighted" = true AND "weight" > 0)
    OR ("weighted" = false AND "weight" = 0)
  );

ALTER TABLE "disciplinary_incidents"
  ADD CONSTRAINT "disciplinary_incidents_fixed_growth_impact_check"
  CHECK ("conductImpact" = -5);

CREATE UNIQUE INDEX "concern_escalations_studentId_cycleId_tier_key"
ON "concern_escalations"("studentId", "cycleId", "tier");

CREATE UNIQUE INDEX "disciplinary_incidents_escalationId_key"
ON "disciplinary_incidents"("escalationId");

ALTER TABLE "disciplinary_incidents"
  ADD CONSTRAINT "disciplinary_incidents_escalationId_fkey"
  FOREIGN KEY ("escalationId") REFERENCES "concern_escalations"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "anomaly_flags_cycleId_type_subjectType_subjectId_key"
ON "anomaly_flags"("cycleId", "type", "subjectType", "subjectId");

CREATE UNIQUE INDEX "notifications_growth_tier2_once_idx"
ON "notifications"("schoolId", "sourceType", "sourceId")
WHERE "sourceType" = 'GROWTH_TIER2' AND "sourceId" IS NOT NULL;

CREATE UNIQUE INDEX "activity_events_growth_incident_once_idx"
ON "activity_events"("schoolId", "studentId", "type", "sourceType", "sourceId")
WHERE "sourceType" = 'TIER3_INCIDENT' AND "sourceId" IS NOT NULL;

-- A locked cycle is a permanent report. The API already rejects mutations, and
-- these database guards make that invariant hold for scripts and future code too.
CREATE OR REPLACE FUNCTION prevent_locked_growth_cycle_mutation()
RETURNS trigger AS $$
BEGIN
  IF OLD."status" = 'LOCKED'::"GrowthCycleStatus" THEN
    RAISE EXCEPTION 'Locked Growth cycles are immutable'
      USING ERRCODE = 'check_violation';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER growth_cycles_locked_immutable
BEFORE UPDATE OR DELETE ON "growth_cycles"
FOR EACH ROW EXECUTE FUNCTION prevent_locked_growth_cycle_mutation();

CREATE OR REPLACE FUNCTION prevent_locked_growth_cycle_child_mutation()
RETURNS trigger AS $$
DECLARE
  target_cycle_id UUID;
  cycle_status "GrowthCycleStatus";
  source_row JSONB;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    source_row := to_jsonb(OLD);
    target_cycle_id := NULLIF(source_row ->> 'cycleId', '')::UUID;
    SELECT "status" INTO cycle_status
    FROM "growth_cycles"
    WHERE "id" = target_cycle_id;

    IF cycle_status = 'LOCKED'::"GrowthCycleStatus" THEN
      RAISE EXCEPTION 'Evidence for a locked Growth cycle is immutable'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF TG_OP <> 'DELETE' THEN
    source_row := to_jsonb(NEW);
    target_cycle_id := NULLIF(source_row ->> 'cycleId', '')::UUID;
    SELECT "status" INTO cycle_status
    FROM "growth_cycles"
    WHERE "id" = target_cycle_id;

    IF cycle_status = 'LOCKED'::"GrowthCycleStatus" THEN
      RAISE EXCEPTION 'Evidence for a locked Growth cycle is immutable'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER growth_snapshots_locked_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "growth_score_snapshots"
FOR EACH ROW EXECUTE FUNCTION prevent_locked_growth_cycle_child_mutation();

CREATE TRIGGER growth_observations_locked_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "observations"
FOR EACH ROW EXECUTE FUNCTION prevent_locked_growth_cycle_child_mutation();

CREATE TRIGGER growth_concerns_locked_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "concern_escalations"
FOR EACH ROW EXECUTE FUNCTION prevent_locked_growth_cycle_child_mutation();

CREATE TRIGGER growth_incidents_locked_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "disciplinary_incidents"
FOR EACH ROW EXECUTE FUNCTION prevent_locked_growth_cycle_child_mutation();

CREATE TRIGGER growth_activity_events_locked_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "activity_events"
FOR EACH ROW EXECUTE FUNCTION prevent_locked_growth_cycle_child_mutation();

CREATE TRIGGER growth_anomalies_locked_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "anomaly_flags"
FOR EACH ROW EXECUTE FUNCTION prevent_locked_growth_cycle_child_mutation();

CREATE OR REPLACE FUNCTION prevent_locked_growth_dimension_mutation()
RETURNS trigger AS $$
DECLARE
  target_snapshot_id UUID;
  cycle_status "GrowthCycleStatus";
BEGIN
  IF TG_OP <> 'INSERT' THEN
    target_snapshot_id := OLD."snapshotId";
    SELECT cycle."status" INTO cycle_status
    FROM "growth_score_snapshots" AS snapshot
    JOIN "growth_cycles" AS cycle ON cycle."id" = snapshot."cycleId"
    WHERE snapshot."id" = target_snapshot_id;

    IF cycle_status = 'LOCKED'::"GrowthCycleStatus" THEN
      RAISE EXCEPTION 'Dimension scores for a locked Growth cycle are immutable'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF TG_OP <> 'DELETE' THEN
    target_snapshot_id := NEW."snapshotId";
    SELECT cycle."status" INTO cycle_status
    FROM "growth_score_snapshots" AS snapshot
    JOIN "growth_cycles" AS cycle ON cycle."id" = snapshot."cycleId"
    WHERE snapshot."id" = target_snapshot_id;

    IF cycle_status = 'LOCKED'::"GrowthCycleStatus" THEN
      RAISE EXCEPTION 'Dimension scores for a locked Growth cycle are immutable'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER growth_dimension_scores_locked_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "dimension_scores"
FOR EACH ROW EXECUTE FUNCTION prevent_locked_growth_dimension_mutation();

-- Tier-3 logging is deliberately separate from Growth-cycle recalculation.
INSERT INTO "permissions" (
  "id", "schoolId", "slug", "name", "module", "description", "createdAt", "updatedAt"
)
SELECT
  gen_random_uuid(), school."id", 'incident:create', 'Log Formal Incidents', 'growth',
  'Log a formal Tier-3 incident only after an acknowledged concern escalation.',
  CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "schools" AS school
ON CONFLICT ("schoolId", "slug") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId", "createdAt")
SELECT role."id", permission."id", CURRENT_TIMESTAMP
FROM "roles" AS role
JOIN "permissions" AS permission
  ON permission."schoolId" = role."schoolId"
 AND permission."slug" = 'incident:create'
WHERE role."slug" IN ('principal', 'school-admin')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Baseline School Admins may log confirmed incidents, but only a Principal or
-- an explicitly delegated custom role may recalculate a school Growth cycle.
DELETE FROM "role_permissions" AS mapping
USING "roles" AS role, "permissions" AS permission
WHERE mapping."roleId" = role."id"
  AND mapping."permissionId" = permission."id"
  AND role."schoolId" = permission."schoolId"
  AND role."slug" = 'school-admin'
  AND permission."slug" = 'growth:manage';

-- Existing tenants receive the same observation-tag registry as newly
-- provisioned schools.
INSERT INTO "observation_tags" ("id", "schoolId", "type", "label", "slug", "isActive", "sortOrder")
SELECT gen_random_uuid(), school."id", tag.type::"ObservationType", tag.label, tag.slug, true, tag.sort_order
FROM "schools" AS school
CROSS JOIN (
  VALUES
    ('PRAISE', 'Helpful', 'helpful', 1),
    ('PRAISE', 'Consistent', 'consistent', 2),
    ('PRAISE', 'Respectful', 'respectful', 3),
    ('PRAISE', 'Improved effort', 'improved-effort', 4),
    ('PRAISE', 'Leadership', 'leadership', 5),
    ('PRAISE', 'Creative thinking', 'creative-thinking', 6),
    ('PRAISE', 'Teamwork', 'teamwork', 7),
    ('PRAISE', 'Takes initiative', 'takes-initiative', 8),
    ('PRAISE', 'Shows curiosity', 'shows-curiosity', 9),
    ('PRAISE', 'Positive presence', 'positive-presence', 10),
    ('PRAISE', 'Academic improvement', 'academic-improvement', 11),
    ('PRAISE', 'Responsibility', 'responsibility', 12),
    ('PRAISE', 'Supports peers', 'supports-peers', 13),
    ('PRAISE', 'Persistent', 'persistent', 14),
    ('CONCERN', 'Disruptive', 'disruptive', 101),
    ('CONCERN', 'Homework concern', 'homework-concern', 102),
    ('CONCERN', 'Participation withdrawal', 'participation-withdrawal', 103),
    ('CONCERN', 'Unexplained absence', 'unexplained-absence', 104),
    ('CONCERN', 'Appears distressed', 'appears-distressed', 105),
    ('CONCERN', 'Peer relationship concern', 'peer-relationship-concern', 106),
    ('CONCERN', 'Academic decline', 'academic-decline', 107)
) AS tag(type, label, slug, sort_order)
ON CONFLICT ("schoolId", "slug") DO NOTHING;

-- This final statement is the launch boundary. Existing schools are upgraded
-- idempotently only after every Growth invariant and default above is present.
INSERT INTO "feature_flags" (
  "id", "schoolId", "key", "enabled", "config", "description", "createdAt", "updatedAt"
)
SELECT
  gen_random_uuid(), school."id", 'growth.enabled', true, NULL,
  'Fifteen-day append-only Growth cycles with protected observation and incident workflows.',
  CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "schools" AS school
ON CONFLICT ("schoolId", "key") DO UPDATE SET
  "enabled" = true,
  "description" = EXCLUDED."description",
  "updatedAt" = CURRENT_TIMESTAMP;
