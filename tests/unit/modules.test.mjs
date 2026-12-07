import { test } from "node:test";
import assert from "node:assert/strict";

// background.js registers listeners at load and needs the browser global; its imports are covered here.
test("background modules resolve their imports", async () => {
  const pipeline = await import("../../extension/background/pipeline.js");
  assert.equal(typeof pipeline.runPipeline, "function");
});
