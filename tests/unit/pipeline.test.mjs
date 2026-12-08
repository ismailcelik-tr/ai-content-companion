import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { runPipeline } from "../../extension/background/pipeline.js";
import { MAX_PREFILL_URL_LENGTH } from "../../extension/chatgpt/transfer.js";

const EXTRACT_DELAY_MS = 30;
const LONG_TEXT_CHARS = MAX_PREFILL_URL_LENGTH;

const CHATGPT_TAB_ID = 20;

function fakeBrowser(text = "Body", { granted = false, fillResult = { ok: true } } = {}) {
  const calls = { tabsCreated: [], notifications: [], badges: [], windowsCreated: [], chatgptScripts: [], copied: [] };
  globalThis.browser = {
    scripting: {
      async executeScript({ target, func }) {
        if (target.tabId === CHATGPT_TAB_ID) {
          calls.chatgptScripts.push(String(func));
          return [{ result: fillResult }];
        }

        if (!func) {
          return [{}];
        }

        await sleep(EXTRACT_DELAY_MS);
        return [{ result: { ok: true, article: { title: "T", url: "https://news.example/a", text } } }];
      },
    },
    tabs: {
      create: async (props) => {
        calls.tabsCreated.push(props);
        return { id: CHATGPT_TAB_ID };
      },
      get: async (tabId) => ({ id: tabId, status: "complete", url: "https://chatgpt.com/" }),
      onUpdated: { addListener() {}, removeListener() {} },
    },
    permissions: { contains: async () => granted },
    notifications: { create: async (...args) => calls.notifications.push(args.at(-1)) },
    action: { setBadgeText: async (props) => calls.badges.push(props) },
    runtime: { getURL: (path) => `moz-extension://test/${path}` },
    i18n: { getUILanguage: () => "de", getMessage: (key) => key },
    windows: { create: async (props) => calls.windowsCreated.push(props), update: async () => {} },
  };
  Object.defineProperty(globalThis.navigator, "clipboard", {
    configurable: true,
    value: { writeText: async (value) => calls.copied.push(value) },
  });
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

test("long content is pasted into ChatGPT in the source window and sent, without a window", async () => {
  const calls = fakeBrowser("x".repeat(LONG_TEXT_CHARS), { granted: true });
  await runPipeline({ id: 10, windowId: 3, url: "https://news.example/a" });
  assert.deepEqual(calls.tabsCreated, [{ url: "https://chatgpt.com/", windowId: 3 }]);
  assert.ok(calls.chatgptScripts.some((func) => /fillComposer/.test(func)));
  assert.ok(calls.chatgptScripts.some((func) => /submitComposer/.test(func)));
  assert.equal(calls.windowsCreated.length, 0);
  assert.equal(calls.notifications.length, 0);
  assert.equal(calls.copied.length, 0);
});

test("long content without the chatgpt.com permission is copied and reported", async () => {
  const calls = fakeBrowser("x".repeat(LONG_TEXT_CHARS));
  await runPipeline({ id: 12, windowId: 3, url: "https://news.example/a" });
  assert.equal(calls.copied.length, 1);
  assert.match(calls.copied[0], /x{100}/);
  assert.equal(calls.notifications.length, 1);
  assert.match(JSON.stringify(calls.notifications[0]), /error_FILL_PERMISSION/);
});

test("long content that cannot be pasted is copied and reported", async () => {
  const calls = fakeBrowser("x".repeat(LONG_TEXT_CHARS), { granted: true, fillResult: { ok: false, code: "FILL_FAILED" } });
  await runPipeline({ id: 13, windowId: 3, url: "https://news.example/a" });
  assert.equal(calls.copied.length, 1);
  assert.match(JSON.stringify(calls.notifications[0]), /error_FILL_FAILED/);
  assert.ok(calls.chatgptScripts.every((func) => !/submitComposer/.test(func)));
});

test("the prompt asks for a summary in the browser language", async () => {
  const calls = fakeBrowser();
  await runPipeline({ id: 11, windowId: 1, url: "https://news.example/a" });
  const prompt = decodeURIComponent(new URL(calls.tabsCreated[0].url).searchParams.get("q"));
  assert.match(prompt, /comprehensive German summary/);
});
