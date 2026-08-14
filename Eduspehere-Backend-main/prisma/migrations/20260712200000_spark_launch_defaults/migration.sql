UPDATE "feature_flags"
SET "enabled" = TRUE
WHERE "key" IN ('spark.enabled', 'spark.perClass');
