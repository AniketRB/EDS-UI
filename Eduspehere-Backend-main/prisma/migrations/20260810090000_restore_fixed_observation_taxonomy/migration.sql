-- Observation tags are a fixed server-owned taxonomy. Preserve non-canonical
-- rows for historical assignments, but remove them from future selection.
UPDATE "observation_tags"
SET "isActive" = FALSE,
    "minPoints" = 0,
    "maxPoints" = 0;

WITH canonical("type", "label", "slug", "sortOrder") AS (
  VALUES
    ('PRAISE'::"ObservationType", 'Helpful', 'helpful', 1),
    ('PRAISE'::"ObservationType", 'Consistent', 'consistent', 2),
    ('PRAISE'::"ObservationType", 'Respectful', 'respectful', 3),
    ('PRAISE'::"ObservationType", 'Improved effort', 'improved-effort', 4),
    ('PRAISE'::"ObservationType", 'Leadership', 'leadership', 5),
    ('PRAISE'::"ObservationType", 'Creative thinking', 'creative-thinking', 6),
    ('PRAISE'::"ObservationType", 'Teamwork', 'teamwork', 7),
    ('PRAISE'::"ObservationType", 'Takes initiative', 'takes-initiative', 8),
    ('PRAISE'::"ObservationType", 'Shows curiosity', 'shows-curiosity', 9),
    ('PRAISE'::"ObservationType", 'Positive presence', 'positive-presence', 10),
    ('PRAISE'::"ObservationType", 'Academic improvement', 'academic-improvement', 11),
    ('PRAISE'::"ObservationType", 'Responsibility', 'responsibility', 12),
    ('PRAISE'::"ObservationType", 'Supports peers', 'supports-peers', 13),
    ('PRAISE'::"ObservationType", 'Persistent', 'persistent', 14),
    ('CONCERN'::"ObservationType", 'Disruptive', 'disruptive', 101),
    ('CONCERN'::"ObservationType", 'Homework concern', 'homework-concern', 102),
    ('CONCERN'::"ObservationType", 'Participation withdrawal', 'participation-withdrawal', 103),
    ('CONCERN'::"ObservationType", 'Unexplained absence', 'unexplained-absence', 104),
    ('CONCERN'::"ObservationType", 'Appears distressed', 'appears-distressed', 105),
    ('CONCERN'::"ObservationType", 'Peer relationship concern', 'peer-relationship-concern', 106),
    ('CONCERN'::"ObservationType", 'Academic decline', 'academic-decline', 107)
)
UPDATE "observation_tags" AS tag
SET "type" = canonical."type",
    "label" = canonical."label",
    "sortOrder" = canonical."sortOrder",
    "isActive" = TRUE,
    "minPoints" = 0,
    "maxPoints" = 0
FROM canonical
WHERE tag."schoolId" IS NOT NULL
  AND tag."slug" = canonical."slug";

WITH canonical("type", "label", "slug", "sortOrder") AS (
  VALUES
    ('PRAISE'::"ObservationType", 'Helpful', 'helpful', 1),
    ('PRAISE'::"ObservationType", 'Consistent', 'consistent', 2),
    ('PRAISE'::"ObservationType", 'Respectful', 'respectful', 3),
    ('PRAISE'::"ObservationType", 'Improved effort', 'improved-effort', 4),
    ('PRAISE'::"ObservationType", 'Leadership', 'leadership', 5),
    ('PRAISE'::"ObservationType", 'Creative thinking', 'creative-thinking', 6),
    ('PRAISE'::"ObservationType", 'Teamwork', 'teamwork', 7),
    ('PRAISE'::"ObservationType", 'Takes initiative', 'takes-initiative', 8),
    ('PRAISE'::"ObservationType", 'Shows curiosity', 'shows-curiosity', 9),
    ('PRAISE'::"ObservationType", 'Positive presence', 'positive-presence', 10),
    ('PRAISE'::"ObservationType", 'Academic improvement', 'academic-improvement', 11),
    ('PRAISE'::"ObservationType", 'Responsibility', 'responsibility', 12),
    ('PRAISE'::"ObservationType", 'Supports peers', 'supports-peers', 13),
    ('PRAISE'::"ObservationType", 'Persistent', 'persistent', 14),
    ('CONCERN'::"ObservationType", 'Disruptive', 'disruptive', 101),
    ('CONCERN'::"ObservationType", 'Homework concern', 'homework-concern', 102),
    ('CONCERN'::"ObservationType", 'Participation withdrawal', 'participation-withdrawal', 103),
    ('CONCERN'::"ObservationType", 'Unexplained absence', 'unexplained-absence', 104),
    ('CONCERN'::"ObservationType", 'Appears distressed', 'appears-distressed', 105),
    ('CONCERN'::"ObservationType", 'Peer relationship concern', 'peer-relationship-concern', 106),
    ('CONCERN'::"ObservationType", 'Academic decline', 'academic-decline', 107)
)
INSERT INTO "observation_tags"
  ("id", "schoolId", "type", "label", "slug", "isActive", "sortOrder", "minPoints", "maxPoints")
SELECT
  gen_random_uuid(), school."id", canonical."type", canonical."label", canonical."slug",
  TRUE, canonical."sortOrder", 0, 0
FROM "schools" AS school
CROSS JOIN canonical
WHERE NOT EXISTS (
  SELECT 1
  FROM "observation_tags" AS existing
  WHERE existing."schoolId" = school."id"
    AND existing."slug" = canonical."slug"
);
