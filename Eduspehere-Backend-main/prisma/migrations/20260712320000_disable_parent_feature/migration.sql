UPDATE "feature_flags"
SET
  "enabled" = FALSE,
  "description" = 'Deferred parent-facing capability; not part of the five-actor product scope.',
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'parentLinks.enabled';
