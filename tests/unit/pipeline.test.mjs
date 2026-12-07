import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { runPipeline } from "../../extension/background/pipeline.js";

const EXTRACT_DELAY_MS = 30;

function fakeBrowser() {
  const calls = { tabsCreated: [], notifications: [], badges: [] };
  globalThis.browser = {
    scripting: {
      async executeScript({ func }) {
        if (!func) {
          return [{}];
        }

        await sleep(EXTRACT_DELAY_MS);
        return [{ result: { ok: true, article: { title: "T", url: "https://news.example/a", text: "Body" } } }];
      },
    },
    tabs: { create: async (props) => calls.tabsCreated.push(props) },
    notifications: { create: async (props) => calls.notifications.push(props) },
    action: { setBadgeText: async (props) => calls.badges.push(props) },
    runtime: { getURL: (path) => `moz-extension://test/${path}` },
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
