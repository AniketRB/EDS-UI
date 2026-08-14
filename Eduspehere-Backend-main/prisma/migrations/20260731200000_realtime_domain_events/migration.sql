BEGIN;

CREATE TYPE "DomainEventAudience" AS ENUM (
  'USER',
  'SCHOOL',
  'SCHOOL_STAFF',
  'SCHOOL_LEADERS'
);

CREATE TABLE "domain_events" (
  "sequence" BIGSERIAL NOT NULL,
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "schoolId" UUID NOT NULL,
  "audience" "DomainEventAudience" NOT NULL,
  "audienceUserId" UUID,
  "eventType" VARCHAR(160) NOT NULL,
  "domain" VARCHAR(80) NOT NULL,
  "action" VARCHAR(40) NOT NULL,
  "aggregateType" VARCHAR(120),
  "aggregateId" UUID,
  "payload" JSONB,
  "occurredAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "domain_events_pkey" PRIMARY KEY ("sequence")
);

CREATE UNIQUE INDEX "domain_events_id_key" ON "domain_events"("id");
CREATE INDEX "domain_events_schoolId_sequence_idx"
ON "domain_events"("schoolId", "sequence");
CREATE INDEX "domain_events_audienceUserId_sequence_idx"
ON "domain_events"("audienceUserId", "sequence");
CREATE INDEX "domain_events_expiresAt_idx" ON "domain_events"("expiresAt");

ALTER TABLE "domain_events"
ADD CONSTRAINT "domain_events_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "domain_events"
ADD CONSTRAINT "domain_events_audienceUserId_fkey"
FOREIGN KEY ("audienceUserId") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION notify_edusphere_domain_event(event_sequence BIGINT)
RETURNS VOID AS $$
BEGIN
  PERFORM pg_notify(
    'edusphere_domain_events_v1',
    json_build_object('sequence', event_sequence)::text
  );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION capture_edusphere_audit_domain_event()
RETURNS TRIGGER AS $$
DECLARE
  event_domain TEXT;
  event_sequence BIGINT;
BEGIN
  IF NEW."schoolId" IS NULL THEN
    RETURN NEW;
  END IF;

  event_domain := CASE
    WHEN NEW."entityType" ~* '(Role|Permission|UserRole|UserPermission|Invitation|User$)'
      THEN 'identity'
    WHEN NEW."entityType" ~* '(Academic|Class|Section|Subject|Enrollment|TeacherAssignment|Timetable)'
      THEN 'academics'
    WHEN NEW."entityType" ~* '(Growth|Observation|Incident|Anomaly|Performance)'
      THEN 'growth'
    WHEN NEW."entityType" ~* '(Quiz|Question)'
      THEN 'quizzes'
    WHEN NEW."entityType" ~* '(Resource|Homework)'
      THEN 'resources'
    WHEN NEW."entityType" ~* 'Spark'
      THEN 'spark'
    WHEN NEW."entityType" ~* 'Echo'
      THEN 'echo'
    WHEN NEW."entityType" ~* '(Achievement|Honour|HousePoint)'
      THEN 'recognition'
    WHEN NEW."entityType" ~* '(Wall|PublicationConsent)'
      THEN 'wall'
    WHEN NEW."entityType" ~* '(Announcement|TeacherNotice|Notification)'
      THEN 'communications'
    WHEN NEW."entityType" ~* 'WorkUpdate'
      THEN 'work-updates'
    WHEN NEW."entityType" ~* 'Planner'
      THEN 'planner'
    WHEN NEW."entityType" ~* 'Drop'
      THEN 'drop'
    WHEN NEW."entityType" ~* 'Media'
      THEN 'media'
    WHEN NEW."entityType" ~* '(School|Config|Feature)'
      THEN 'school'
    ELSE 'operations'
  END;

  INSERT INTO "domain_events" (
    "schoolId",
    "audience",
    "eventType",
    "domain",
    "action",
    "aggregateType",
    "aggregateId",
    "payload",
    "expiresAt"
  )
  VALUES (
    NEW."schoolId",
    'SCHOOL_STAFF',
    event_domain || '.changed.v1',
    event_domain,
    NEW."action"::text,
    NEW."entityType",
    NEW."entityId",
    jsonb_build_object('source', 'transactional-audit'),
    CURRENT_TIMESTAMP + INTERVAL '7 days'
  )
  RETURNING "sequence" INTO event_sequence;

  PERFORM notify_edusphere_domain_event(event_sequence);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_logs_capture_domain_event"
AFTER INSERT ON "audit_logs"
FOR EACH ROW
EXECUTE FUNCTION capture_edusphere_audit_domain_event();

CREATE OR REPLACE FUNCTION capture_edusphere_notification_recipient_event()
RETURNS TRIGGER AS $$
DECLARE
  target_user_id UUID;
  target_school_id UUID;
  notification_category TEXT;
  event_sequence BIGINT;
BEGIN
  SELECT
    COALESCE(NEW."userId", student."userId"),
    notification."schoolId",
    notification."category"::text
  INTO target_user_id, target_school_id, notification_category
  FROM "notifications" AS notification
  LEFT JOIN "student_profiles" AS student ON student."id" = NEW."studentId"
  WHERE notification."id" = NEW."notificationId";

  IF target_user_id IS NULL OR target_school_id IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO "domain_events" (
    "schoolId",
    "audience",
    "audienceUserId",
    "eventType",
    "domain",
    "action",
    "aggregateType",
    "aggregateId",
    "payload",
    "expiresAt"
  )
  VALUES (
    target_school_id,
    'USER',
    target_user_id,
    'communications.notification.created.v1',
    'communications',
    'CREATE',
    'Notification',
    NEW."notificationId",
    jsonb_build_object('category', notification_category),
    CURRENT_TIMESTAMP + INTERVAL '7 days'
  )
  RETURNING "sequence" INTO event_sequence;

  PERFORM notify_edusphere_domain_event(event_sequence);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "notification_recipients_capture_created_event"
AFTER INSERT ON "notification_recipients"
FOR EACH ROW
EXECUTE FUNCTION capture_edusphere_notification_recipient_event();

CREATE OR REPLACE FUNCTION capture_edusphere_notification_delivery_event()
RETURNS TRIGGER AS $$
DECLARE
  target_user_id UUID;
  target_school_id UUID;
  user_event_sequence BIGINT;
  staff_event_sequence BIGINT;
BEGIN
  IF NEW."readAt" IS NOT DISTINCT FROM OLD."readAt"
    AND NEW."acknowledgedAt" IS NOT DISTINCT FROM OLD."acknowledgedAt" THEN
    RETURN NEW;
  END IF;

  SELECT
    COALESCE(NEW."userId", student."userId"),
    notification."schoolId"
  INTO target_user_id, target_school_id
  FROM "notifications" AS notification
  LEFT JOIN "student_profiles" AS student ON student."id" = NEW."studentId"
  WHERE notification."id" = NEW."notificationId";

  IF target_school_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF target_user_id IS NOT NULL THEN
    INSERT INTO "domain_events" (
      "schoolId",
      "audience",
      "audienceUserId",
      "eventType",
      "domain",
      "action",
      "aggregateType",
      "aggregateId",
      "payload",
      "expiresAt"
    )
    VALUES (
      target_school_id,
      'USER',
      target_user_id,
      'communications.notification.delivery-changed.v1',
      'communications',
      'UPDATE',
      'Notification',
      NEW."notificationId",
      jsonb_build_object('source', 'recipient-state'),
      CURRENT_TIMESTAMP + INTERVAL '7 days'
    )
    RETURNING "sequence" INTO user_event_sequence;

    PERFORM notify_edusphere_domain_event(user_event_sequence);
  END IF;

  INSERT INTO "domain_events" (
    "schoolId",
    "audience",
    "eventType",
    "domain",
    "action",
    "aggregateType",
    "aggregateId",
    "payload",
    "expiresAt"
  )
  VALUES (
    target_school_id,
    'SCHOOL_STAFF',
    'communications.delivery.changed.v1',
    'communications',
    'UPDATE',
    'Notification',
    NEW."notificationId",
    jsonb_build_object('source', 'recipient-state'),
    CURRENT_TIMESTAMP + INTERVAL '7 days'
  )
  RETURNING "sequence" INTO staff_event_sequence;

  PERFORM notify_edusphere_domain_event(staff_event_sequence);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "notification_recipients_capture_delivery_event"
AFTER UPDATE OF "readAt", "acknowledgedAt" ON "notification_recipients"
FOR EACH ROW
EXECUTE FUNCTION capture_edusphere_notification_delivery_event();

COMMIT;
