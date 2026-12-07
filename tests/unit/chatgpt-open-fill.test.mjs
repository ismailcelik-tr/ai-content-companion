import { test } from "node:test";
import assert from "node:assert/strict";
import { fillChatGpt, FillOutcome } from "../../extension/chatgpt/fill.js";

function fakeBrowser({ granted = true, fillResult = { ok: true } } = {}) {
  const calls = { scripts: [] };
  globalThis.browser = {
    permissions: { contains: async () => granted },
    tabs: {
      get: async (tabId) => ({ id: tabId, status: "complete", url: "https://chatgpt.com/" }),
      onUpdated: { addListener() {}, removeListener() {} },
    },
    scripting: {
      async executeScript(details) {
        calls.scripts.push(details);
        return details.func ? [{ result: fillResult }] : [{}];
      },
    },
  };
  return calls;
}

test("a loaded ChatGPT tab gets the fill script and the text", async () => {
  const calls = fakeBrowser();
  assert.equal(await fillChatGpt(5, "prompt text"), FillOutcome.FILLED);
  assert.deepEqual(calls.scripts[0].files, ["content/chatgpt-fill.js"]);
  assert.deepEqual(calls.scripts[1].args, ["prompt text"]);
  assert.equal(calls.scripts[1].target.tabId, 5);
});

test("without the chatgpt.com permission nothing is injected", async () => {
  const calls = fakeBrowser({ granted: false });
  assert.equal(await fillChatGpt(5, "prompt text"), FillOutcome.NO_PERMISSION);
  assert.equal(calls.scripts.length, 0);
});

test("a composer that cannot be filled reports failure", async () => {
  fakeBrowser({ fillResult: { ok: false, code: "COMPOSER_NOT_FOUND" } });
  assert.equal(await fillChatGpt(5, "prompt text"), FillOutcome.FAILED);
});

test("an injection error reports failure", async () => {
  fakeBrowser();
  globalThis.browser.scripting.executeScript = async () => {
    throw new Error("Missing host permission");
  };
  assert.equal(await fillChatGpt(5, "prompt text"), FillOutcome.FAILED);
});

test("injection waits until the tab has left about:blank", async () => {
  const calls = fakeBrowser();
  let listener = null;
  globalThis.browser.tabs.get = async (tabId) => ({ id: tabId, status: "complete", url: "about:blank" });
  globalThis.browser.tabs.onUpdated.addListener = (fn) => {
    listener = fn;
  };
  const outcome = fillChatGpt(5, "prompt text");
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(calls.scripts.length, 0);
  listener(5, { status: "complete" }, { id: 5, status: "complete", url: "https://chatgpt.com/" });
  assert.equal(await outcome, FillOutcome.FILLED);
});
