import { test } from "node:test";
import assert from "node:assert/strict";
import { planTransfer, prefillUrl, CHATGPT_URL } from "../../extension/chatgpt/transfer.js";

test("short prompts go through the prefill URL", () => {
  assert.equal(CHATGPT_URL, "https://chatgpt.com/");
  assert.deepEqual(planTransfer("kısa", 100), { mode: "url", url: "https://chatgpt.com/?q=k%C4%B1sa" });
});

test("the limit applies to the encoded URL, not the character count", () => {
  assert.deepEqual(planTransfer("ş".repeat(20), 100), { mode: "window" });
});

test("a URL exactly at the limit still uses the prefill", () => {
  const exact = "a".repeat(100 - prefillUrl("").length);
  assert.equal(planTransfer(exact, 100).mode, "url");
  assert.equal(planTransfer(exact + "a", 100).mode, "window");
});
