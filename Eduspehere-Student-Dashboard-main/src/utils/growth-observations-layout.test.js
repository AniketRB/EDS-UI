import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("My Growth exposes a responsive own-observations workspace", async () => {
  const [pageSource, apiSource, constantsSource, inboxSource] =
    await Promise.all([
      read("pages/Growth/StudentGrowthPage.jsx"),
      read("api/growth.api.js"),
      read("utils/api.constants.js"),
      read("pages/Notifications/NotificationInbox.jsx"),
    ]);

  assert.match(pageSource, /growth-observations-tab/);
  assert.match(pageSource, />\s*Observations\s*</);
  assert.match(pageSource, /Feedback/);
  assert.match(pageSource, /Observation rating/);
  assert.match(pageSource, /no points deducted/i);
  assert.match(pageSource, /min-w-0 max-w-full/);
  assert.match(apiSource, /getOwnObservations/);
  assert.match(constantsSource, /\/school\/growth\/me\/observations/);
  assert.match(inboxSource, /growth\?tab=observations/);
  assert.match(inboxSource, /View observations/);
});
