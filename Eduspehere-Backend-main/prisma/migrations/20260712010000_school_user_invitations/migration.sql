CREATE TYPE "CredentialDeliveryState" AS ENUM ('PENDING', 'QUEUED', 'FAILED');

CREATE TABLE "school_user_invitation_requests" (
    "id" UUID NOT NULL,
    "actorUserId" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "invitedUserId" UUID NOT NULL,
    "idempotencyKey" VARCHAR(160) NOT NULL,
    "requestHash" VARCHAR(64) NOT NULL,
    "deliveryState" "CredentialDeliveryState" NOT NULL DEFAULT 'PENDING',
    "deliveryAttemptedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "school_user_invitation_requests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "school_user_invitation_requests_invitedUserId_key"
ON "school_user_invitation_requests"("invitedUserId");

CREATE UNIQUE INDEX "school_user_invitation_requests_actorUserId_idempotencyKey_key"
ON "school_user_invitation_requests"("actorUserId", "idempotencyKey");

CREATE INDEX "school_user_invitation_requests_schoolId_createdAt_idx"
ON "school_user_invitation_requests"("schoolId", "createdAt");

ALTER TABLE "school_user_invitation_requests"
ADD CONSTRAINT "school_user_invitation_requests_actorUserId_fkey"
FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "school_user_invitation_requests"
ADD CONSTRAINT "school_user_invitation_requests_schoolId_fkey"
FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "school_user_invitation_requests"
ADD CONSTRAINT "school_user_invitation_requests_invitedUserId_fkey"
FOREIGN KEY ("invitedUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
