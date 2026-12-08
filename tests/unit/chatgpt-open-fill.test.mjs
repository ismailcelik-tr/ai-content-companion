import { test } from "node:test";
import assert from "node:assert/strict";
import { fillChatGpt, FillOutcome, sendPrompt } from "../../extension/chatgpt/fill.js";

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
  assert.deepEqual(calls.scripts[0].files, ["/content/chatgpt-fill.js"]);
  assert.deepEqual(calls.scripts[1].args, ["prompt text"]);
  assert.equal(calls.scripts[1].target.tabId, 5);
});

// Firefox resolves a relative path against the calling page: from the
// long-content window it became long-content/content/chatgpt-fill.js.
test("the fill script path does not depend on the calling page", async () => {
  const calls = fakeBrowser();
  await fillChatGpt(5, "prompt text");
  await sendPrompt(5);
  for (const script of calls.scripts.filter((s) => s.files)) {
    assert.ok(script.files.every((file) => file.startsWith("/")), script.files.join());
  }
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

test("a filled composer is followed by turning thinking on", async () => {
  const calls = fakeBrowser();
  assert.equal(await fillChatGpt(5, "prompt text"), FillOutcome.FILLED);
  assert.match(String(calls.scripts[2].func), /enableThinking/);
});

test("a thinking failure does not undo a fill", async () => {
  const calls = fakeBrowser();
  const execute = globalThis.browser.scripting.executeScript;
  globalThis.browser.scripting.executeScript = async (details) => {
    if (calls.scripts.length === 2) {
      throw new Error("Thinking button gone");
    }
    return execute(details);
  };
  assert.equal(await fillChatGpt(5, "prompt text"), FillOutcome.FILLED);
});

test("a tab opened by URL gets thinking turned on, then the prompt sent", async () => {
  const calls = fakeBrowser();
  assert.equal(await sendPrompt(5), true);
  assert.deepEqual(calls.scripts[0].files, ["/content/chatgpt-fill.js"]);
  assert.match(String(calls.scripts[1].func), /enableThinking/);
  assert.match(String(calls.scripts[2].func), /submitComposer/);
});

test("a thinking failure still lets the prompt be sent", async () => {
  const calls = fakeBrowser();
  const execute = globalThis.browser.scripting.executeScript;
  globalThis.browser.scripting.executeScript = async (details) => {
    if (calls.scripts.length === 1) {
      calls.scripts.push(details);
      return [{ result: { ok: false, code: "THINKING_NOT_FOUND" } }];
    }
    return execute(details);
  };
  assert.equal(await sendPrompt(5), true);
  assert.match(String(calls.scripts[2].func), /submitComposer/);
});

test("a composer that cannot be sent reports it", async () => {
  fakeBrowser({ fillResult: { ok: false, code: "SUBMIT_NOT_READY" } });
  assert.equal(await sendPrompt(5), false);
});

test("without the chatgpt.com permission nothing is sent", async () => {
  const calls = fakeBrowser({ granted: false });
  assert.equal(await sendPrompt(5), false);
  assert.equal(calls.scripts.length, 0);
});

test("a permission check that throws does not reject sending", async () => {
  fakeBrowser();
  globalThis.browser.permissions.contains = async () => {
    throw new Error("permissions unavailable");
  };
  assert.equal(await sendPrompt(5), false);
});

test("filled long content is sent after thinking is turned on", async () => {
  const calls = fakeBrowser();
  assert.equal(await fillChatGpt(5, "prompt text"), FillOutcome.FILLED);
  const funcs = calls.scripts.map((s) => String(s.func));
  assert.match(funcs[2], /enableThinking/);
  assert.match(funcs[3], /submitComposer/);
});

test("long content that could not be filled is not sent", async () => {
  const calls = fakeBrowser({ fillResult: { ok: false, code: "FILL_FAILED" } });
  assert.equal(await fillChatGpt(5, "prompt text"), FillOutcome.FAILED);
  assert.ok(calls.scripts.every((s) => !/submitComposer/.test(String(s.func))));
});

test("a send failure does not undo a fill", async () => {
  const calls = fakeBrowser();
  const execute = globalThis.browser.scripting.executeScript;
  globalThis.browser.scripting.executeScript = async (details) => {
    if (/submitComposer/.test(String(details.func))) {
      throw new Error("Send button gone");
    }
    return execute(details);
  };
  assert.equal(await fillChatGpt(5, "prompt text"), FillOutcome.FILLED);
  assert.equal(calls.scripts.length, 3);
});
