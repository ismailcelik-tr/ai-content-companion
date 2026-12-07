import { test } from "node:test";
import assert from "node:assert/strict";
import { openLongContent } from "../../extension/background/pending.js";

const PAYLOAD = { prompt: "p", title: "t", windowId: 3 };

function fakeBrowser() {
  const store = {};
  const calls = { removed: [] };
  let nextId = 100;
  globalThis.browser = {
    runtime: { getURL: (path) => `moz-extension://test/${path}` },
    storage: {
      session: {
        get: async (key) => (key in store ? { [key]: store[key] } : {}),
        set: async (items) => Object.assign(store, items),
      },
    },
    windows: {
      create: async () => ({ id: nextId++ }),
      remove: async (id) => calls.removed.push(id),
    },
  };
  return calls;
}

test("the first long-content window closes nothing", async () => {
  const calls = fakeBrowser();
  await openLongContent(PAYLOAD);
  assert.deepEqual(calls.removed, []);
});

test("a new long-content window closes the previous one", async () => {
  const calls = fakeBrowser();
  await openLongContent(PAYLOAD);
  await openLongContent(PAYLOAD);
  assert.deepEqual(calls.removed, [100]);
});

test("a previous window the user already closed does not block the new one", async () => {
  const calls = fakeBrowser();
  await openLongContent(PAYLOAD);
  globalThis.browser.windows.remove = async () => {
    throw new Error("Invalid window ID: 100");
  };
  await openLongContent(PAYLOAD);
  await openLongContent(PAYLOAD);
  assert.deepEqual(calls.removed, []);
});
