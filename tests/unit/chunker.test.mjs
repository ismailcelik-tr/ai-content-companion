import { test } from "node:test";
import assert from "node:assert/strict";
import { splitPrompt, WRAPPER_MAX } from "../../extension/chatgpt/chunker.js";

const HEADER = /^PART \d+\/\d+\. [^\n]*\n\n/;
const unwrap = (part) => part.replace(HEADER, "");

test("a prompt within the limit stays one unwrapped part", () => {
  assert.deepEqual(splitPrompt("short", 100), ["short"]);
});

test("parts respect the limit and lose no content", () => {
  const src = ["line1", "x".repeat(250), "line3"].join("\n");
  const parts = splitPrompt(src, 100);
  assert.ok(parts.length > 1);
  assert.ok(parts.every((p) => p.length <= 100 + WRAPPER_MAX));
  assert.equal(parts.map(unwrap).join(""), src);
});

test("parts carry ordered headers and the last one releases the task", () => {
  const parts = splitPrompt("a\n".repeat(120), 100);
  const n = parts.length;
  parts.forEach((p, i) => assert.ok(p.startsWith(`PART ${i + 1}/${n}.`), p.slice(0, 20)));
  assert.match(parts[0], /Reply only "OK 1\/\d+"/);
  assert.match(parts.at(-1), /All parts received/);
});
