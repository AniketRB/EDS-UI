ALTER TYPE "ResourceType" ADD VALUE IF NOT EXISTS 'REFLECTION';
ALTER TYPE "ResourceType" ADD VALUE IF NOT EXISTS 'OPINION';
ALTER TYPE "ResourceType" ADD VALUE IF NOT EXISTS 'OBSERVATION';
ALTER TYPE "ResourceType" ADD VALUE IF NOT EXISTS 'POLL';
ALTER TYPE "ResourceType" ADD VALUE IF NOT EXISTS 'SURVEY';

UPDATE "permissions"
SET "name" = 'Acknowledge and Respond to Learning Activities',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'resources:participate';

UPDATE "permissions"
SET "name" = 'Manage Assigned Class Learning Activities',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "slug" = 'resources:manage';
