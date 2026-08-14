import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const readSparkPage = () =>
  readFile(
    new URL("../pages/Spark/StudentSparkPage.jsx", import.meta.url),
    "utf8",
  );

test("mobile Spark streak action clears the bottom navigation and page content", async () => {
  const source = await readSparkPage();

  assert.ok(source.includes("pb-24 sm:p-6 sm:pb-24 md:pb-6"));
  assert.ok(
    source.includes(
      "bottom-[calc(5.75rem+env(safe-area-inset-bottom))]",
    ),
  );
  assert.ok(source.includes("size-14"));
  assert.ok(source.includes("md:bottom-8"));
  assert.ok(source.includes("md:size-16"));
  assert.equal(source.includes("fixed bottom-5 right-5"), false);
});
