import { CHATGPT_URL } from "./transfer.js";

const CHATGPT_ORIGIN = "https://chatgpt.com/*";
const FILL_SCRIPT = "content/chatgpt-fill.js";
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

export async function fillChatGpt(tabId, text) {
  if (!(await browser.permissions.contains({ origins: [CHATGPT_ORIGIN] }))) {
    return FillOutcome.NO_PERMISSION;
  }

  try {
    await waitForLoad(tabId);
    const target = { tabId };
    await browser.scripting.executeScript({ target, files: [FILL_SCRIPT] });
    const [injection] = await browser.scripting.executeScript({
      target,
      func: (value) => globalThis.ACC.fillComposer(document, value),
      args: [text],
    });
    return injection?.result?.ok ? FillOutcome.FILLED : FillOutcome.FAILED;
  } catch (error) {
    console.error("ChatGPT fill failed", error);
    return FillOutcome.FAILED;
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
