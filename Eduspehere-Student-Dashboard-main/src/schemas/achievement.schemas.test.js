import assert from "node:assert/strict";
import test from "node:test";
import {
  achievementSubmissionSchema,
  buildAchievementSubmissionBody,
} from "./achievement.schemas.js";

const evidenceAssetId = "119e690b-3327-4bf7-8710-589ecd497a84";
const categoryId = "219e690b-3327-4bf7-8710-589ecd497a84";

test("accepts strict achievement fields and requires vault evidence", () => {
  const parsed = achievementSubmissionSchema.parse({
    title: "  Robotics finalist  ",
    categoryId,
    description: "  Built a safe rover.  ",
    evidenceAssetId,
  });
  assert.equal(parsed.title, "Robotics finalist");
  assert.equal(parsed.description, "Built a safe rover.");
  assert.equal(
    achievementSubmissionSchema.safeParse({
      title: "Robotics finalist",
      categoryId,
      description: "",
      evidenceAssetId: "not-a-uuid",
    }).success,
    false,
  );
  assert.equal(
    achievementSubmissionSchema.safeParse({
      title: "Robotics finalist",
      categoryId,
      description: "",
      evidenceUrl: "https://external.example/rover",
    }).success,
    false,
  );
});

test("builds only the student-owned backend achievement object", () => {
  assert.deepEqual(
    buildAchievementSubmissionBody({
      title: "  Robotics finalist  ",
      categoryId,
      description: "",
      evidenceAssetId,
    }),
    {
      achievement: {
        title: "Robotics finalist",
        categoryId,
        evidenceAssetId,
      },
    },
  );
  assert.deepEqual(
    buildAchievementSubmissionBody({
      title: "Robotics finalist",
      categoryId,
      evidenceAssetId,
    }),
    {
      achievement: {
        title: "Robotics finalist",
        categoryId,
        evidenceAssetId,
      },
    },
  );
});
