import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { cn } from "../lib/utils.js";

const cardSource = () =>
  readFile(new URL("../components/ui/card.jsx", import.meta.url), "utf8");

test("custom card padding overrides shared content padding at every breakpoint", async () => {
  const source = await cardSource();

  assert.ok(source.includes('cn("p-5 pt-0", className)'));
  assert.equal(source.includes("sm:pt-0"), false);
  assert.equal(cn("p-5 pt-0", "p-10 text-center"), "p-10 text-center");
});
