ALTER TABLE "wall_posts"
DROP CONSTRAINT IF EXISTS "wall_posts_publication_state_check";

ALTER TABLE "wall_posts"
ADD CONSTRAINT "wall_posts_publication_state_check"
CHECK (
  (
    "status" = 'PUBLISHED'
    AND "publishedAt" IS NOT NULL
    AND "archivedAt" IS NULL
    AND (
      ("scope" = 'SCHOOL' AND "public" = TRUE)
      OR
      ("scope" = 'CLASS' AND "public" = FALSE)
    )
  )
  OR
  (
    "status" = 'ARCHIVED'
    AND "public" = FALSE
    AND "publishedAt" IS NULL
    AND "archivedAt" IS NOT NULL
  )
  OR
  (
    "status" NOT IN ('PUBLISHED', 'ARCHIVED')
    AND "public" = FALSE
    AND "publishedAt" IS NULL
    AND "archivedAt" IS NULL
  )
);
