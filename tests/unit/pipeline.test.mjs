import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { runPipeline } from "../../extension/background/pipeline.js";
import { MAX_PREFILL_URL_LENGTH } from "../../extension/chatgpt/transfer.js";

const EXTRACT_DELAY_MS = 30;
const LONG_TEXT_CHARS = MAX_PREFILL_URL_LENGTH;

function fakeBrowser(text = "Body") {
  const calls = { tabsCreated: [], notifications: [], badges: [], stored: [], windowsCreated: [] };
  globalThis.browser = {
    scripting: {
      async executeScript({ func }) {
        if (!func) {
          return [{}];
        }

        await sleep(EXTRACT_DELAY_MS);
        return [{ result: { ok: true, article: { title: "T", url: "https://news.example/a", text } } }];
      },
    },
    tabs: { create: async (props) => calls.tabsCreated.push(props) },
    permissions: { contains: async () => false },
    notifications: { create: async (props) => calls.notifications.push(props) },
    action: { setBadgeText: async (props) => calls.badges.push(props) },
    runtime: { getURL: (path) => `moz-extension://test/${path}` },
    i18n: { getUILanguage: () => "de" },
    storage: { session: { get: async () => ({}), set: async (items) => calls.stored.push(items) } },
    windows: { create: async (props) => calls.windowsCreated.push(props) },
  };
  return calls;
}

test("a second click while a tab is processing does not start another run", async () => {
  const calls = fakeBrowser();
  const tab = { id: 7, url: "https://news.example/a" };
  await Promise.all([runPipeline(tab), runPipeline(tab)]);
  assert.equal(calls.tabsCreated.length, 1);
  assert.match(calls.tabsCreated[0].url, /^https:\/\/chatgpt\.com\/\?q=/);
});

test("the toolbar badge shows work in progress and clears afterwards", async () => {
  const calls = fakeBrowser();
  await runPipeline({ id: 8, url: "https://news.example/a" });
  assert.ok(calls.badges.length >= 2);
  assert.notEqual(calls.badges[0].text, "");
  assert.deepEqual(calls.badges.at(-1), { tabId: 8, text: "" });
});

test("a finished run can be started again on the same tab", async () => {
  const calls = fakeBrowser();
  const tab = { id: 9, url: "https://news.example/a" };
  await runPipeline(tab);
  await runPipeline(tab);
  assert.equal(calls.tabsCreated.length, 2);
});

test("the long-content payload remembers the source window", async () => {
  const calls = fakeBrowser("x".repeat(LONG_TEXT_CHARS));
  await runPipeline({ id: 10, windowId: 3, url: "https://news.example/a" });
  assert.equal(calls.windowsCreated.length, 1);
  assert.equal(calls.stored[0].pendingPrompt.windowId, 3);
});

test("the prompt asks for a summary in the browser language", async () => {
  const calls = fakeBrowser();
  await runPipeline({ id: 11, windowId: 1, url: "https://news.example/a" });
  const prompt = decodeURIComponent(new URL(calls.tabsCreated[0].url).searchParams.get("q"));
  assert.match(prompt, /comprehensive German summary/);
});
