import { CHATGPT_URL } from "./transfer.js";

const CHATGPT_ORIGIN = "https://chatgpt.com/*";
// Absolute: Firefox resolves a relative path against the calling page.
const FILL_SCRIPT = "/content/chatgpt-fill.js";
const LOAD_TIMEOUT_MS = 20000;

export const FillOutcome = Object.freeze({
  FILLED: "filled",
  NO_PERMISSION: "no-permission",
  FAILED: "failed",
});

// Open ChatGPT in the window the user started from, never in the calling popup.
// Observed: getLastFocused({ windowTypes: ["normal"] }) returned the popup.
export async function openChatGpt(windowId) {
  try {
    const tab = await browser.tabs.create({ url: CHATGPT_URL, windowId });
    await browser.windows.update(windowId, { focused: true });
    return tab;
  } catch (error) {
    console.warn("Source window unavailable", error);
    const window = await browser.windows.create({ url: CHATGPT_URL });
    return window.tabs[0];
  }
}

function hasPermission() {
  return browser.permissions.contains({ origins: [CHATGPT_ORIGIN] });
}

async function inject(tabId) {
  await waitForLoad(tabId);
  await browser.scripting.executeScript({ target: { tabId }, files: [FILL_SCRIPT] });
}

async function clickThinking(tabId) {
  try {
    const [injection] = await browser.scripting.executeScript({
      target: { tabId },
      func: () => globalThis.ACC.enableThinking(document),
    });
    return injection?.result?.ok === true;
  } catch (error) {
    console.warn("ChatGPT thinking toggle failed", error);
    return false;
  }
}

// Clicks Send once the composer holds text. Never rejects.
async function submit(tabId) {
  try {
    const [injection] = await browser.scripting.executeScript({
      target: { tabId },
      func: () => globalThis.ACC.submitComposer(document),
    });
    return injection?.result?.ok === true;
  } catch (error) {
    console.warn("ChatGPT send failed", error);
    return false;
  }
}

// Long content is sent too (user decision, 2026-12-08); a failed send
// leaves the text unsent in the composer.
export async function fillChatGpt(tabId, text) {
  if (!(await hasPermission())) {
    return FillOutcome.NO_PERMISSION;
  }

  try {
    await inject(tabId);
    const [injection] = await browser.scripting.executeScript({
      target: { tabId },
      func: (value) => globalThis.ACC.fillComposer(document, value),
      args: [text],
    });
    if (!injection?.result?.ok) {
      console.warn("ChatGPT fill failed", injection?.result?.code);
      return FillOutcome.FAILED;
    }
  } catch (error) {
    console.error("ChatGPT fill failed", error);
    return FillOutcome.FAILED;
  }

  await clickThinking(tabId);
  await submit(tabId);
  return FillOutcome.FILLED;
}

// For a prompt ChatGPT prefilled from the URL. Thinking is attempted, not
// required. Never rejects: callers do not await it. Without the chatgpt.com
// permission the prompt waits unsent, as before.
export async function sendPrompt(tabId) {
  try {
    if (!(await hasPermission())) {
      return false;
    }

    await inject(tabId);
    await clickThinking(tabId);
    return await submit(tabId);
  } catch (error) {
    console.warn("ChatGPT send failed", error);
    return false;
  }
}

function waitForLoad(tabId) {
  return new Promise((resolve, reject) => {
    const finish = (error) => {
      clearTimeout(timer);
      browser.tabs.onUpdated.removeListener(listener);
      if (error) {
        reject(error);
        return;
      }

      resolve();
    };

    // A new tab can report its initial about:blank as complete.
    const loaded = (tab) => tab.status === "complete" && tab.url?.startsWith(CHATGPT_URL);
    const listener = (id, changeInfo, tab) => {
      if (loaded(tab)) {
        finish();
      }
    };

    const timer = setTimeout(() => finish(new Error("ChatGPT did not load")), LOAD_TIMEOUT_MS);
    browser.tabs.onUpdated.addListener(listener, { tabId, properties: ["status"] });
    browser.tabs.get(tabId).then((tab) => {
      if (loaded(tab)) {
        finish();
      }
    }, finish);
  });
}
