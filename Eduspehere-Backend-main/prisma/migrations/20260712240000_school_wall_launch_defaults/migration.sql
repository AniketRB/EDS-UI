UPDATE "feature_flags"
SET
  "enabled" = TRUE,
  "description" = 'Public approved School Wall.',
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'schoolWall.enabled';
